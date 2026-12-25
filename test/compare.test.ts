// Compares this package's tokenizer with Blood's own TextMate grammar, character by character. A
// difference that isn't listed in `intended` fails.
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { officialTokens, ourTokens } from "./kinds.ts";

interface Difference {
  official: string;
  ours: string;
  text: string;
  before: string;
  after: string;
  /** The lines before this one. */
  above: string;
  line: number;
}

/** Every run of characters that the two grammars read as different kinds. */
function differences(source: string): Difference[] {
  const official = officialTokens(source);
  const ours = ourTokens(source);
  return source.split("\n").flatMap((text, row, lines) => {
    const a = official[row]!;
    const b = ours[row]!;
    assert.equal(a.length, text.length);
    assert.equal(b.length, text.length);
    const found: Difference[] = [];
    for (let start = 0, end; start < text.length; start = end) {
      end = start + 1;
      while (end < text.length && a[end] === a[start] && b[end] === b[start]) end++;
      if (a[start] === b[start]) continue;
      found.push({
        official: a[start]!,
        ours: b[start]!,
        text: text.slice(start, end),
        before: text.slice(0, start),
        after: text.slice(end),
        above: lines.slice(0, row).join("\n"),
        line: row + 1,
      });
    }
    return found;
  });
}

/** The differences we want, why, and code that shows each one. */
const intended: { name: string; reason: string; examples: string[]; accepts(difference: Difference): boolean }[] = [
  {
    name: "a word after a dot is a member",
    reason: "Blood accepts keywords as member names, so `edge.from` and `Options.default()` contain no keyword.",
    examples: ["edge.from", "std.test.Asserts", "Options.default()", "it.loop", "x.true", "lanes.simd < 4"],
    accepts: ({ official, ours, text, before }) =>
      /(^|[^.])\.$/.test(before) && /^[a-z_]+$/.test(text)
      && ["keyword", "control keyword", "constant", "self", "primitive type"].includes(official)
      && ["plain", "function"].includes(ours),
  },
  {
    name: "a word after a range is not a member",
    reason: "The official grammar takes the last dot of `..` for a member's dot, so it misses types and keywords there.",
    examples: ["0..u8.MAX", "0..race { a(), b() }", "@limit(0..u8.MAX) x"],
    accepts: ({ official, ours, text, before }) =>
      before.endsWith("..") && /^[a-z_]\w*$/.test(text)
      && ["plain", "function"].includes(official)
      && ["primitive type", "control keyword"].includes(ours),
  },
  {
    name: "tuple indexes are separate numbers",
    reason: "In `pair.0.1` Blood reads two indexes. The official grammar reads the fraction `0.1`.",
    examples: ["pair.0.1"],
    accepts: ({ official, ours, text, before, after }) =>
      official === "number" && ours === "operator" && text === "." && /\.\d+$/.test(before) && /^\d/.test(after),
  },
  {
    name: "an attribute ends at its name or closing parenthesis",
    reason: "The official grammar extends it to the next space or delimiter, so it misses a comment or attribute that touches it.",
    examples: ["@inline// note", "@inline/// doc", "@ptr@color"],
    accepts: ({ official, ours, before }) =>
      official === "plain" && ["comment", "doc comment", "attribute"].includes(ours) && /@[\w.]+$/.test(before),
  },
  {
    name: "a hash pin may start with a digit",
    reason: "Blood reads `@#` and any hexadecimal digits as a pin. The official grammar only accepts a letter first.",
    examples: ["std.sort@#4c2a1b"],
    accepts: ({ official, ours, text }) => official !== "attribute" && ours === "attribute" && /^(@#)?[0-9a-f]*$/.test(text),
  },
  {
    name: "what follows a hash pin is a call",
    reason: "The official grammar reads the arguments of `g@#ab12cd(...)` as those of an attribute, so it misses keywords and calls.",
    examples: ["g@#ab12cd(if a { 1 } else { 2 })"],
    accepts: ({ official, ours, before }) =>
      /@#[0-9a-f]+\(/.test(before) && official === "plain" && ["keyword", "control keyword", "function", "operator"].includes(ours),
  },
  {
    name: "attribute arguments may hold character and byte literals",
    reason: "The official grammar only knows ordinary and raw strings there, so `'\"'` opens a string that never ends.",
    examples: ["@csv(quote: '\"', comma: ',') x", "@magic(b\"BM\") x"],
    accepts: ({ official, ours, text, before, after }) =>
      /@[\w.]+\([^)]*$/.test(before) && (
        ours === "character"
        || (ours === "string" && /^[bc]$/.test(text) && after.startsWith('"'))
        || (official === "string" && before.includes(`'"'`))
      ),
  },
  {
    name: "attribute arguments may hold comments",
    reason: "Blood accepts them. The official grammar reads them as arguments, so a quote or `)` in one throws off the lines below.",
    examples: ["@derive(\n  Copy, // small\n  Eq,\n) x"],
    accepts: ({ official, ours, text }) => official === "plain" && ours === "comment" && text.startsWith("//"),
  },
  {
    name: "`//` inside an interpolation is not a comment",
    reason: "Blood allows no comments there. Reading one hides the closing brace, so the lines below look like a string.",
    examples: ['"${a // b}"'],
    // The `//` must come before the brace that closes the interpolation.
    accepts: ({ official, before, text }) => official === "comment" && /\$\{[^}"]*\/\//.test(before + text),
  },
  {
    name: "a tagged block string may hold quotes",
    reason: "The official grammar only opens a block string where no name touches the quotes. After `html.strict` it reads an ordinary string, which ends at the next quote.",
    examples: ['html.strict"""\n    <annotation-xml encoding="text/html">\n    """?'],
    // The last tagged `"""` above must still be open: no line since then starts with `"""`.
    accepts: ({ ours, above }) => ours === "string" && /\w"""[ \t]*(?:\n(?![ \t]*"""(?!")).*)*$/.test(above),
  },
];

const describe = ({ line, before, text, after, official, ours }: Difference) =>
  `line ${line}: ${before}«${text}»${after}\n  official: ${official}, ours: ${ours}`;

const fixtures = new URL("fixtures/", import.meta.url);

for (const path of globSync("**/*.blood", { cwd: fixtures }).sort()) {
  test(`matches the official grammar: ${path}`, () => {
    const unexpected = differences(readFileSync(new URL(path, fixtures), "utf8"))
      .filter((difference) => !intended.some(({ accepts }) => accepts(difference)));
    assert.deepEqual(unexpected.map(describe), []);
  });
}

for (const { name, examples, accepts } of intended) {
  test(`intended difference: ${name}`, () => {
    for (const example of examples) {
      const found = differences(example);
      assert.notEqual(found.length, 0, `both grammars now agree on: ${example}`);
      assert.deepEqual(found.filter((difference) => !accepts(difference)).map(describe), []);
    }
  });
}
