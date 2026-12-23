// Reads Blood source with both grammars and gives every character a kind that can be compared.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import oniguruma from "vscode-oniguruma";
import textmate from "vscode-textmate";
import { bloodLanguageId, registerBlood } from "../src/index.ts";
import { monaco } from "./monaco.ts";

/** The kind of each character, line by line. */
export type Kinds = string[][];

// First match wins, so a more specific prefix comes before a shorter one.
const officialKinds: [scope: string, kind: string][] = [
  ["comment.line.documentation", "doc comment"],
  ["comment", "comment"],
  ["constant.character.escape", "escape"],
  ["constant.character", "character"],
  ["constant.language", "constant"],
  ["constant.numeric", "number"],
  ["entity.name.attribute", "attribute"],
  ["entity.name.function", "function"],
  ["entity.name.type", "type"],
  ["keyword.control", "control keyword"],
  ["keyword.operator", "operator"],
  ["keyword.other", "keyword"],
  ["punctuation.definition.annotation", "attribute"],
  ["punctuation.section.embedded", "interpolation"],
  ["storage.type.string", "string"],
  ["storage", "keyword"],
  ["string", "string"],
  ["support.type.primitive", "primitive type"],
  ["variable.interpolation", "interpolation"],
  ["variable.language", "self"],
  ["variable.other.enummember", "variant"],
  ["variable.other", "plain"],
  // Regions with no color of their own.
  ["meta.annotation.arguments", "plain"],
  ["meta.embedded", "plain"],
  ["source", "plain"],
];

const ourKinds: [token: string, kind: string][] = [
  ["annotation", "attribute"],
  ["comment.doc", "doc comment"],
  ["comment", "comment"],
  ["delimiter.interpolation", "interpolation"],
  ["delimiter", "plain"],
  ["function", "function"],
  ["identifier", "plain"],
  ["keyword.constant", "constant"],
  ["keyword.flow", "control keyword"],
  ["keyword", "keyword"],
  ["number", "number"],
  ["operator", "operator"],
  ["string.char", "character"],
  ["string.escape", "escape"],
  ["string", "string"],
  ["type.primitive", "primitive type"],
  ["type", "type"],
  ["variable.enummember", "variant"],
  ["variable.interpolation", "interpolation"],
  ["variable.language", "self"],
];

function kindOf(name: string, table: [string, string][]): string {
  const row = table.find(([prefix]) => name === prefix || name.startsWith(`${prefix}.`));
  if (!row) throw new Error(`no kind for "${name}"`);
  return row[1];
}

const grammarPath = new URL("fixtures/upstream/blood.tmLanguage.json", import.meta.url);

await oniguruma.loadWASM(readFileSync(createRequire(import.meta.url).resolve("vscode-oniguruma/release/onig.wasm")));
const registry = new textmate.Registry({
  onigLib: Promise.resolve(oniguruma),
  loadGrammar: async () => textmate.parseRawGrammar(readFileSync(grammarPath, "utf8"), "blood.tmLanguage.json"),
});
const grammar = (await registry.loadGrammar("source.blood"))!;

export function officialTokens(source: string): Kinds {
  let state = textmate.INITIAL;
  return source.split("\n").map((line) => {
    const { tokens, ruleStack } = grammar.tokenizeLine(line, state);
    state = ruleStack;
    return tokens.flatMap(({ startIndex, endIndex, scopes }) =>
      Array(Math.min(endIndex, line.length) - startIndex).fill(kindOf(scopes.at(-1)!, officialKinds)));
  });
}

registerBlood(monaco);

export function ourTokens(source: string): Kinds {
  const lines = source.split("\n");
  return monaco.editor.tokenize(source, bloodLanguageId).map((tokens, row) =>
    tokens.flatMap(({ offset, type }, index) => {
      const end = tokens[index + 1]?.offset ?? lines[row]!.length;
      return Array(end - offset).fill(type === "" ? "plain" : kindOf(type, ourKinds));
    }));
}
