# monaco-blood

[Blood](https://github.com/anomalyco/blood) support for the [Monaco editor](https://github.com/microsoft/monaco-editor): syntax highlighting, comment toggling, bracket matching and indentation.

It needs no WebAssembly and has no dependencies besides Monaco. Highlighting follows Blood 0.0.23.

## Install

```sh
npm install monaco-blood monaco-editor
```

It needs `monaco-editor` 0.50 or later.

## Use

```ts
import * as monaco from "monaco-editor";
import { registerBlood } from "monaco-blood";

registerBlood(monaco);

monaco.editor.create(document.getElementById("editor")!, {
  language: "blood",
  value: 'pub fn greet(name: str) -> str { "hello, $name" }',
});
```

Models with a `.blood` file name also open as Blood. Calling `registerBlood` again with the same Monaco instance does nothing.

| Export | What it is |
|---|---|
| `registerBlood(monaco)` | Adds Blood to the Monaco instance you pass in |
| `bloodLanguageId` | The language id, `"blood"` |
| `bloodLanguage` | The Monarch tokenizer, for `monaco.languages.setMonarchTokensProvider` |
| `bloodLanguageConfiguration` | Comments, brackets and indentation, for `monaco.languages.setLanguageConfiguration` |

## Colors

Monaco's built-in themes work as they are. They have no color for functions and operators, so a theme of your own can say more:

```ts
monaco.editor.defineTheme("my-dark", {
  base: "vs-dark",
  inherit: true,
  colors: {},
  rules: [{ token: "function.blood", foreground: "DCDCAA" }],
});
monaco.editor.setTheme("my-dark");
```

| Token | Used for |
|---|---|
| `keyword`, `keyword.flow`, `keyword.constant` | Definitions and modifiers, control flow, `true` and `false` |
| `type`, `type.primitive` | `Vec`, `u64` |
| `function` | A name followed by `(` |
| `variable.enummember` | `.Some`, and any other capitalized name after a dot |
| `variable.language` | `self` and `Self` |
| `annotation` | `@derive` |
| `string`, `string.raw`, `string.char`, `string.escape` | Strings, characters and escapes |
| `variable.interpolation`, `delimiter.interpolation` | `$name`, and the `${` and `}` around an expression |
| `number`, `number.hex`, `number.octal`, `number.binary`, `number.float` | Numbers |
| `comment`, `comment.doc` | `//`, `///` |
| `operator`, `delimiter`, `identifier` | Everything else |

Every token ends in `.blood`, so a rule for `function.blood` leaves other languages alone.

## Errors, hovers and go to definition

This package doesn't check code. Blood's language server does, but `blood lsp` is a program and can't run in the browser. An app with a backend on the user's machine can connect the two:

1. The backend starts `blood lsp` in the project folder and talks to it over standard input and output.
2. The page opens a WebSocket to the backend. The backend passes messages both ways. On the program's side each message starts with a `Content-Length` header, and on the WebSocket it is plain JSON.
3. The page gives that WebSocket to a language client. Monaco 0.55 and later has one:

   ```ts
   const transport = await monaco.lsp.WebSocketTransport.connectTo({ address: "ws://127.0.0.1:4000/lsp" });
   new monaco.lsp.MonacoLspClient(transport);
   ```

Give each model the real `file://` address of its file, so that the server can find it. Accept connections only from your own page, by checking the `Origin` header and a token, because any website can try to open a WebSocket to localhost.

In Blood 0.0.23 the server reports errors as you type and offers hovers, go to definition, symbols and folding. It has no completion yet.

This package contains neither the backend nor the client. The server's side of this was tried with a small script, but not the whole chain with Monaco.

## Development

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run demo    # http://127.0.0.1:8000
```

The tests compare this tokenizer with Blood's official TextMate grammar on real Blood files. The few intended differences and their reasons are in [`test/compare.test.ts`](https://github.com/aewing/monaco-blood/blob/main/test/compare.test.ts). Any other difference fails.

To publish, raise `version` in `package.json` and merge it. The `publish` workflow puts a version that npm doesn't have on npm, and then makes the release on GitHub.

The package's settings on npm must list this repository and `publish.yml` as a trusted publisher that may run `npm publish`. npm drops a new entry that publishes nothing within two days, and `npm publish` then fails with a 404. Add the entry again and rerun the workflow.

## License

[MIT](LICENSE). The tokenizer and language configuration are adapted from Blood's own, which are MIT, copyright Anomaly.
