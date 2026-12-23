// Loads the real Monaco in Node. It needs a DOM to start, and it imports CSS files, which Node can't.
import { registerHooks } from "node:module";
// @ts-expect-error jsdom ships no types.
import { JSDOM } from "jsdom";

registerHooks({
  load(url, context, nextLoad) {
    return url.endsWith(".css")
      ? { format: "module", source: "", shortCircuit: true }
      : nextLoad(url, context);
  },
});

const { window } = new JSDOM("", { pretendToBeVisual: true });
// jsdom can't draw, and an editor needs something to draw on.
window.HTMLCanvasElement.prototype.getContext = () =>
  new Proxy({}, { get: (_, name) => (String(name).endsWith("PixelRatio") ? undefined : () => ({ width: 0 })) });

const globals = ["document", "customElements", "Element", "HTMLElement", "MutationObserver", "UIEvent", "MouseEvent", "KeyboardEvent"] as const;
Object.assign(globalThis, { window }, Object.fromEntries(globals.map((name) => [name, window[name]])), {
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  CSS: { escape: (value: string) => value },
});

// Older versions have the same module under another name.
const olderName: string = "monaco-editor/esm/vs/editor/editor.api.js";
export const monaco = await import("monaco-editor/editor")
  .catch(() => import(olderName) as Promise<typeof import("monaco-editor/editor")>);
