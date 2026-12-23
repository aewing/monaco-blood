import * as monaco from "monaco-editor/editor";
import "monaco-editor/features/register.all";
import { bloodLanguageId, registerBlood } from "../src/index.ts";
import sample from "./sample.blood";

window.MonacoEnvironment = {
  getWorker: () => new Worker("out/editor.worker.js", { type: "module" }),
};

registerBlood(monaco);

const asked = new URLSearchParams(location.search).get("theme");
let dark = asked ? asked === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;

monaco.editor.create(document.getElementById("editor")!, {
  value: sample,
  language: bloodLanguageId,
  automaticLayout: true,
  fontSize: 14,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
});

const button = document.getElementById("theme")!;

function show(): void {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  button.textContent = dark ? "Use the light theme" : "Use the dark theme";
  monaco.editor.setTheme(dark ? "vs-dark" : "vs");
}

button.addEventListener("click", () => {
  dark = !dark;
  show();
});
show();
