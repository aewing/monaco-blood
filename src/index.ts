import type * as monaco from "monaco-editor";
import { bloodLanguageConfiguration } from "./configuration.ts";
import { bloodLanguage } from "./tokenizer.ts";

export { bloodLanguage, bloodLanguageConfiguration };

/** The language id to use for Blood models. */
export const bloodLanguageId = "blood";

/** The part of the `monaco-editor` module that `registerBlood` uses. */
export interface MonacoLanguages {
  readonly languages: Pick<
    typeof monaco.languages,
    "getLanguages" | "register" | "setLanguageConfiguration" | "setMonarchTokensProvider"
  >;
}

const registered = new WeakSet<object>();

/**
 * Adds Blood to a Monaco instance: the language id `blood`, `.blood` files, highlighting and
 * editing rules. Later calls with the same instance do nothing.
 */
export function registerBlood({ languages }: MonacoLanguages): void {
  if (registered.has(languages)) return;
  registered.add(languages);

  if (!languages.getLanguages().some((language) => language.id === bloodLanguageId)) {
    languages.register({ id: bloodLanguageId, extensions: [".blood"], aliases: ["Blood", "blood"] });
  }
  languages.setLanguageConfiguration(bloodLanguageId, bloodLanguageConfiguration);
  languages.setMonarchTokensProvider(bloodLanguageId, bloodLanguage);
}
