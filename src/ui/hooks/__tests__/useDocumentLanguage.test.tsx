// @vitest-environment jsdom
//
// ADR 0293: <html lang> names the UI language, so VoiceOver, spell-check and hyphenation
// use it. It follows the applied language: set at startup from the saved preference, and
// after a switch only once the new dictionary has loaded.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const i18n = vi.hoisted(() => {
  const loaded = new Set<string>();
  const pending = new Map<string, () => void>();
  return {
    loaded,
    pending,
    isDictionaryLoaded: (lang: string) => loaded.has(lang),
    loadDictionary: (lang: string) =>
      new Promise<void>((resolve) => {
        pending.set(lang, () => {
          loaded.add(lang);
          resolve();
        });
      }),
  };
});

vi.mock("../../../i18n", () => ({
  isDictionaryLoaded: i18n.isDictionaryLoaded,
  loadDictionary: i18n.loadDictionary,
}));

/** A fresh store and hook, so the store reads the saved language as at startup. */
async function mount() {
  vi.resetModules();
  const { useUiStore } = await import("../../../state/uiStore");
  const { useDocumentLanguage } = await import("../useDocumentLanguage");
  renderHook(() => useDocumentLanguage());
  return useUiStore;
}

const lang = () => document.documentElement.lang;

beforeEach(() => {
  i18n.loaded.clear();
  i18n.loaded.add("en");
  i18n.pending.clear();
  localStorage.clear();
  document.documentElement.lang = "en";
});

afterEach(() => vi.restoreAllMocks());

describe("useDocumentLanguage (ADR 0293)", () => {
  it("names the saved language at startup", async () => {
    localStorage.setItem("ui.language", "cs");
    await mount();
    expect(lang()).toBe("cs");
  });

  it.each(["cs", "ru"] as const)("follows a switch to %s", async (to) => {
    const store = await mount();
    expect(lang()).toBe("en");
    i18n.loaded.add(to);
    act(() => store.getState().setLanguage(to));
    expect(lang()).toBe(to);
  });

  it("keeps the old language while the new dictionary loads", async () => {
    const store = await mount();
    act(() => store.getState().setLanguage("ru"));
    expect(lang()).toBe("en");
    await act(async () => {
      i18n.pending.get("ru")?.();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(lang()).toBe("ru");
  });
});
