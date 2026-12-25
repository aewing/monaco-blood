// Adapted from Blood's TextMate grammar (`editors/textmate/blood.tmLanguage.json`),
// MIT, Copyright (c) 2026 Anomaly. See LICENSE.

import type { languages } from "monaco-editor";

/** Keywords that start a definition or change how one works. */
const definitionKeywords = [
  "fn", "struct", "enum", "trait", "impl", "service", "layer", "bundle", "type", "test", "prop",
  "namespace", "pub", "priv", "mut", "move", "view", "linear", "shareable", "extern", "default",
  "dyn", "let", "const", "requires", "ensures", "needs", "fails", "where", "from", "is", "assert",
  "fail", "quote",
];

const controlKeywords = [
  "if", "else", "match", "loop", "while", "for", "in", "continue", "return", "break", "try",
  "catch", "defer", "errdefer", "provide",
];

const scalarTypes = [
  "bool", "str", "u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64", "f16", "f32", "f64",
];

const reservedWords = {
  "@controlKeywords": "keyword.flow",
  "@definitionKeywords": "keyword",
  "true|false": "keyword.constant",
  "self|Self": "variable.language",
  "@scalarTypes": "type.primitive",
};

/**
 * Monarch tokenizer for Blood.
 *
 * Monarch matches each rule against the rest of the line, so a rule can't look at the text before
 * it. Every rule therefore consumes a whole word, together with the dot before it when that
 * changes its meaning.
 */
export const bloodLanguage: languages.IMonarchLanguage = {
  defaultToken: "",
  tokenPostfix: ".blood",
  start: "start",

  definitionKeywords,
  controlKeywords,
  scalarTypes,

  brackets: [
    { open: "{", close: "}", token: "delimiter.curly" },
    { open: "[", close: "]", token: "delimiter.square" },
    { open: "(", close: ")", token: "delimiter.parenthesis" },
  ],

  digits: /\d(?:[\d_]*\d)?/,
  integerSuffix: /[ui](?:8|16|32|64)/,
  escape: /\\(?:["'\\nrt0]|x[0-9a-fA-F]{2}|u\{\+?[0-9a-fA-F]+\})/,

  tokenizer: {
    // Only the first line of a file can be a shebang.
    start: [
      [/^#!.*/, { token: "comment", switchTo: "@root" }],
      [/(?:)/, { token: "", switchTo: "@root" }],
    ],

    root: [
      { include: "@leading" },
      [/(?:if|while|match|for)\b/, "keyword.flow", "@head"],
      [/(?:requires|ensures)\b/, "keyword", "@head"],
      // These are ordinary names unless a block follows.
      [/scope(?=\s*(?:\{|\(\s*max_concurrency\s*=))/, "keyword.flow"],
      [/with_timeout(?=\s*\()/, "keyword.flow"],
      [/(?:fork|all|race_ok|race)(?=\s*\{)/, "keyword.flow"],
      { include: "@trailing" },
    ],

    // From `if`, `while`, `match`, `for`, `requires` or `ensures` to the block it introduces. In
    // `if all { ... }` the brace belongs to the `if`, so `all` is a name here.
    head: [
      [/(?=[{};)\]]|=>|=(?![=>]))/, "", "@pop"],
      { include: "@leading" },
      [/[([]/, "@brackets", "@group"],
      { include: "@trailing" },
    ],
    group: [
      [/[)\]]/, "@brackets", "@pop"],
      [/[([]/, "@brackets", "@group"],
      { include: "@root" },
    ],

    leading: [
      { include: "@comments" },
      // A hash pin. A call may follow it, so it comes before attributes with arguments.
      [/@#[0-9a-f]+\b/, "annotation"],
      [/(@#?[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)(\()/, ["annotation", { token: "@brackets", next: "@attributeArguments" }]],
      [/@#?[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*/, "annotation"],
      { include: "@literals" },
      [/r#[A-Za-z_]\w*/, "identifier"],
      [/\$\{/, "delimiter.interpolation", "@interpolation"],
      [/\$\([A-Za-z_]\w*\)/, "variable.interpolation"],
      [/\$[A-Za-z_]\w*/, "variable.interpolation"],

      [/\.\.[.=]?/, "operator"],
      [/\.[A-Z]\w*/, "variable.enummember"],
      // A tuple index: `pair.1.0` is two of them, not the fraction `1.0`.
      [/(\.)(\d+)\b/, ["operator", "number"]],
      // Blood reads any word after a dot as a member, even one that is a keyword elsewhere.
      [/(\.)([a-z_]\w*)(?=\s*\()/, ["operator", "function"]],
      [/(\.)((?:r#[A-Za-z_]|[a-z_])\w*)/, ["operator", "identifier"]],
    ],

    comments: [
      [/\/\/\/.*/, "comment.doc"],
      [/\/\/.*/, "comment"],
    ],

    trailing: [
      { include: "@numbers" },
      [/(?:simd|buf)(?=\s*<)/, "type.primitive"],
      [/[A-Za-z_]\w*(?=\s*\()/, { cases: { ...reservedWords, "[A-Z].*": "type", "@default": "function" } }],
      [/[A-Za-z_]\w*/, { cases: { ...reservedWords, "[A-Z].*": "type", "@default": "identifier" } }],
      [/->|=>|==|!=|<=|>=|<<=|>>=|<<|>>|&&|\|\||\?\?|[+\-*/%&|^]=|[+\-*/%&|^!~=<>.?]/, "operator"],
      [/[;,:]/, "delimiter"],
      [/[{}()[\]]/, "@brackets"],
    ],

    numbers: [
      [/0[xX][0-9a-fA-F](?:[0-9a-fA-F_]*[0-9a-fA-F])?@integerSuffix?\b/, "number.hex"],
      [/0[oO][0-7](?:[0-7_]*[0-7])?@integerSuffix?\b/, "number.octal"],
      [/0[bB][01](?:[01_]*[01])?@integerSuffix?\b/, "number.binary"],
      [/@digits(?:\.@digits)?(?:[eE][+-]?@digits)?_?f(?:32|64)\b/, "number.float"],
      [/@digits(?:\.@digits(?:[eE][+-]?@digits)?|[eE][+-]?@digits)\b/, "number.float"],
      [/@digits@integerSuffix?\b/, "number"],
      // Not a number Blood accepts, such as `1u128`.
      [/\d\w*/, ""],
    ],

    literals: [
      [/r(#*)"/, "string.raw", "@rawString.$1"],
      [/"""(?=[ \t]*$)/, "string", "@blockString"],
      [/[bc]"(?!"")/, "string", "@byteString"],
      [/"/, "string", "@string"],
      [/'(?:@escape|[\uD800-\uDBFF][\uDC00-\uDFFF]|[^\\'])'/, "string.char"],
    ],

    // `$S2` is the run of `#` that opened the string.
    rawString: [
      [/"$S2/, "string.raw", "@pop"],
      [/[^"]+|"/, "string.raw"],
    ],
    blockString: [
      [/^[ \t]*"""(?!")/, "string", "@pop"],
      { include: "@stringContent" },
      [/"/, "string"],
    ],
    byteString: [
      [/[^"\\]+/, "string"],
      [/@escape/, "string.escape"],
      [/"/, "string", "@pop"],
      [/\\/, "string"],
    ],
    string: [
      { include: "@stringContent" },
      [/"/, "string", "@pop"],
    ],
    stringContent: [
      [/[^"\\$]+/, "string"],
      [/@escape|\$\$/, "string.escape"],
      [/\$\{/, "delimiter.interpolation", "@interpolation"],
      [/\$[A-Za-z_]\w*/, "variable.interpolation"],
      [/[\\$]/, "string"],
    ],

    // Blood allows no comments here. Reading `//` as one would hide the closing brace and string.
    interpolation: [
      [/\/\/+/, "operator"],
      [/\}/, "delimiter.interpolation", "@pop"],
      [/\{/, "@brackets", "@interpolationBlock"],
      { include: "@root" },
    ],
    interpolationBlock: [
      [/\/\/+/, "operator"],
      [/\}/, "@brackets", "@pop"],
      [/\{/, "@brackets", "@interpolationBlock"],
      { include: "@root" },
    ],

    attributeArguments: [
      [/\)/, "@brackets", "@pop"],
      { include: "@comments" },
      { include: "@literals" },
      { include: "@numbers" },
      // Members, as in `leading`, but the official grammar gives operators no color here. The range
      // comes first, so that `u8` in `0..u8.MAX` stays a type.
      [/\.\.[.=]?/, ""],
      [/(\.)((?:r#[A-Za-z_]|[a-z_])\w*)/, ["", "identifier"]],
      [/r#[A-Za-z_]\w*/, "identifier"],
      [/[A-Za-z_]\w*/, { cases: { "true|false": "keyword.constant", "@scalarTypes": "type.primitive", "[A-Z].*": "type", "@default": "identifier" } }],
      [/[;,:]/, "delimiter"],
      [/[{}([\]]/, "@brackets"],
    ],
  },
};
