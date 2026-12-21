import { useEffect } from "react";
import { useUiStore } from "../../state/uiStore";

/** Keeps <html lang> on the applied UI language (ADR 0293), so VoiceOver, spell-check
 *  and hyphenation use it. The store's language changes only once its dictionary has
 *  loaded, so the attribute never runs ahead of the text. */
export function useDocumentLanguage(): void {
  const language = useUiStore((s) => s.language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
}
