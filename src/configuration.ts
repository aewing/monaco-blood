// Adapted from Blood's `editors/textmate/language-configuration.json`,
// MIT, Copyright (c) 2026 Anomaly. See LICENSE.

import type { languages } from "monaco-editor";

/** Comments, brackets, auto-closing pairs and indentation for Blood. */
export const bloodLanguageConfiguration: languages.LanguageConfiguration = {
  comments: {
    lineComment: "//",
  },
  brackets: [
    ["{", "}"],
    ["[", "]"],
    ["(", ")"],
  ],
  autoClosingPairs: [
    { open: "{", close: "}" },
    { open: "[", close: "]" },
    { open: "(", close: ")" },
    { open: '"', close: '"', notIn: ["string", "comment"] },
  ],
  surroundingPairs: [
    { open: "{", close: "}" },
    { open: "[", close: "]" },
    { open: "(", close: ")" },
    { open: '"', close: '"' },
  ],
  // A block opens with `{`, or with `{` and the parameters of a closure: `names.each { name =>`.
  indentationRules: {
    increaseIndentPattern: /\{(?:[^{}"]*=>)?\s*$/,
    decreaseIndentPattern: /^\s*\}/,
  },
  onEnterRules: [
    // Monaco only knows that a brace pair splits over three lines when the cursor touches both.
    { beforeText: /\{[^{}"]*=>\s*$/, afterText: /^\s*\}/, action: { indentAction: 2 satisfies languages.IndentAction.IndentOutdent } },
  ],
};
