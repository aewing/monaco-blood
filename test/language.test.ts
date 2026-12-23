import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bloodLanguage, bloodLanguageConfiguration, bloodLanguageId, registerBlood } from "../src/index.ts";
import { monaco } from "./monaco.ts";

/** Tokens as `text → type`, without whitespace, brackets and commas. */
function tokens(source: string): string[] {
  const lines = source.split("\n");
  return monaco.editor.tokenize(source, bloodLanguageId).flatMap((line, row) =>
    line.flatMap(({ offset, type }, index) => {
      const text = lines[row]!.slice(offset, line[index + 1]?.offset);
      return /^[\s()[\]{},]*$/.test(text) && type !== "delimiter.interpolation.blood" && !type.startsWith("string")
        ? []
        : [`${text} → ${type.replace(/\.blood$/, "")}`];
    }));
}

registerBlood(monaco);

test("registering twice leaves one language", () => {
  registerBlood(monaco);
  assert.equal(monaco.languages.getLanguages().filter(({ id }) => id === bloodLanguageId).length, 1);
});

test("registering keeps a `blood` id the app added first and fills in the rest", () => {
  const calls: string[] = [];
  const languages = {
    getLanguages: () => [{ id: bloodLanguageId }],
    register: () => void calls.push("register"),
    setLanguageConfiguration: (id: string, value: unknown) => (calls.push(id), assert.equal(value, bloodLanguageConfiguration), { dispose() {} }),
    setMonarchTokensProvider: (id: string, value: unknown) => (calls.push(id), assert.equal(value, bloodLanguage), { dispose() {} }),
  };
  registerBlood({ languages });
  registerBlood({ languages });
  assert.deepEqual(calls, ["blood", "blood"]);
});

test("`.blood` files open as Blood", () => {
  const model = monaco.editor.createModel("", undefined, monaco.Uri.parse("file:///main.blood"));
  assert.equal(model.getLanguageId(), bloodLanguageId);
  model.dispose();
});

test("interpolation holds code, which can hold strings", () => {
  assert.deepEqual(tokens('"a $x ${f("b ${y}")}"'), [
    '"a  → string',
    "$x → variable.interpolation",
    "  → string",
    "${ → delimiter.interpolation",
    "f → function",
    '"b  → string',
    "${ → delimiter.interpolation",
    "y → identifier",
    "} → delimiter.interpolation",
    '" → string',
    "} → delimiter.interpolation",
    '" → string',
  ]);
});

test("braces inside an interpolation don't end it", () => {
  assert.deepEqual(tokens('"${if a { b } else { c }}!"').slice(-3), ["c → identifier", "} → delimiter.interpolation", '!" → string']);
});

test("raw strings end at the quote with as many `#` as they opened with", () => {
  assert.deepEqual(tokens('r##"a"# \\n $x"##.len'), ['r##"a"# \\n $x"## → string.raw', ". → operator", "len → identifier"]);
  assert.deepEqual(tokens('r"C:\\" x'), ['r"C:\\" → string.raw', "x → identifier"]);
});

test("byte and C strings have escapes but no interpolation", () => {
  assert.deepEqual(tokens('b"$x\\xff" c"y"'), ['b"$x → string', "\\xff → string.escape", '" → string', 'c"y" → string']);
});

test("block strings end at a line that starts with the quotes", () => {
  assert.deepEqual(tokens('"""\nsay ""hi"" $x\n  """ y'), ['""" → string', 'say ""hi""  → string', "$x → variable.interpolation", '  """ → string', "y → identifier"]);
});

test("raw identifiers and members are never keywords", () => {
  assert.deepEqual(tokens("r#fn std.r#test.from match"), [
    "r#fn → identifier",
    "std → identifier",
    ". → operator",
    "r#test → identifier",
    ". → operator",
    "from → identifier",
    "match → keyword.flow",
  ]);
});

test("leading-dot variants, attributes and character literals", () => {
  assert.deepEqual(tokens("@cli.Command(short: 'n') .Some('\\u{41}')"), [
    "@cli.Command → annotation",
    "short → identifier",
    ": → delimiter",
    "'n' → string.char",
    ".Some → variable.enummember",
    "'\\u{41}' → string.char",
  ]);
});

test("numbers take separators and only the suffixes Blood has", () => {
  assert.deepEqual(tokens("1_000u64 0xFFu8 0o17 0b10 1.5e-3 2_f32"), [
    "1_000u64 → number",
    "0xFFu8 → number.hex",
    "0o17 → number.octal",
    "0b10 → number.binary",
    "1.5e-3 → number.float",
    "2_f32 → number.float",
  ]);
  assert.deepEqual(tokens("0..n"), ["0 → number", ".. → operator", "n → identifier"]);
});

test("concurrency words are keywords only when a block follows them", () => {
  assert.deepEqual(tokens("race { all }"), ["race → keyword.flow", "all → identifier"]);
  assert.deepEqual(tokens("if all { fork { } }"), ["if → keyword.flow", "all → identifier", "fork → keyword.flow"]);
});

test("a shebang is a comment on the first line only", () => {
  assert.deepEqual(tokens("#!/usr/bin/env blood\nfn"), ["#!/usr/bin/env blood → comment", "fn → keyword"]);
  assert.ok(!tokens("\n#!x").includes("#!x → comment"));
});

test("attribute arguments may hold comments", () => {
  assert.deepEqual(tokens('@derive(\n  Copy, // the "small one (cheap)\n  Eq,\n) pub'), [
    "@derive → annotation",
    "Copy → type",
    '// the "small one (cheap) → comment',
    "Eq → type",
    "pub → keyword",
  ]);
});

test("what follows a hash pin is a call, not attribute arguments", () => {
  for (const pin of ["@#ab12cd", "@#4b12cd"]) {
    assert.deepEqual(tokens(`g${pin}(if a)`), ["g → identifier", `${pin} → annotation`, "if → keyword.flow", "a → identifier"]);
  }
});

test("slashes inside an interpolation don't hide its end", () => {
  assert.deepEqual(tokens('"${a // b}" fn').slice(-4), ["b → identifier", "} → delimiter.interpolation", '" → string', "fn → keyword"]);
});

/** What the editor holds after typing `text` at the end of `before`, with `|` at the cursor. */
async function type(before: string, text: string): Promise<string> {
  const element = document.createElement("div");
  document.body.append(element);
  const model = monaco.editor.createModel(before, bloodLanguageId);
  const editor = monaco.editor.create(element, { model, autoIndent: "full", minimap: { enabled: false } });
  editor.setPosition(model.getFullModelRange().getEndPosition());
  // Monaco indents only where it has read the text, which it does when idle.
  await new Promise((done) => setTimeout(done, 50));
  for (const character of text) editor.trigger("keyboard", "type", { text: character });
  const value = model.getValue();
  const at = model.getOffsetAt(editor.getPosition()!);
  editor.dispose();
  model.dispose();
  element.remove();
  return `${value.slice(0, at)}|${value.slice(at)}`;
}

test("Enter indents inside a block and inside a closure", async () => {
  assert.equal(await type("", "fn f() {\n"), "fn f() {\n    |\n}");
  assert.equal(await type("    ", "v.sort_by { a, b =>\n"), "    v.sort_by { a, b =>\n        |\n    }");
  assert.equal(await type("    v.each { (a: T) -> U =>", "\nx"), "    v.each { (a: T) -> U =>\n        x|");
  assert.equal(await type("    .Some { x } =>", "\n"), "    .Some { x } =>\n    |");
});

test("typing `}` closes a block at its own indentation", async () => {
  assert.equal(await type("fn f() {\n    x\n    ", "}"), "fn f() {\n    x\n}|");
});

test("unfinished code never breaks the tokenizer", () => {
  const source = readFileSync(new URL("fixtures/snippets.blood", import.meta.url), "utf8");
  for (let end = 0; end <= source.length; end++) monaco.editor.tokenize(source.slice(0, end), bloodLanguageId);
  monaco.editor.tokenize('if ("${{'.repeat(200), bloodLanguageId);
});
