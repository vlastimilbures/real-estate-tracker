// i18n entry point: the dictionaries. Components read them through `useT()`
// (src/ui/hooks/useT.ts) as `t.namespace.key` (or `t.namespace.key(params)`); switching
// language in uiStore re-renders them. This module imports no state.
//
// All three load with the app, so a language can be shown the moment it is chosen
// (ADR 0300).
import { cs } from "./cs";
import { en, type Dictionary } from "./en";
import { ru } from "./ru";
import type { Language } from "./types";

export type { Dictionary } from "./en";
export type { Language } from "./types";
export { LANGUAGES } from "./types";
export { APP_NAME } from "./appName";

const DICTIONARIES: Record<Language, Dictionary> = { en, cs, ru };

/** A language's dictionary, for non-hook contexts. */
export function getDict(lang: Language): Dictionary {
  return DICTIONARIES[lang];
}
