// @vitest-environment jsdom
//
// ADR 0293: <html lang> names the UI language, so VoiceOver, spell-check and hyphenation
// use it. It follows the applied language: set at startup from the saved preference, and
// on every switch.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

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
  localStorage.clear();
  document.documentElement.lang = "en";
});

describe("useDocumentLanguage (ADR 0293)", () => {
  it("names the saved language at startup", async () => {
    localStorage.setItem("ui.language", "cs");
    await mount();
    expect(lang()).toBe("cs");
  });

  it.each(["cs", "ru"] as const)("follows a switch to %s", async (to) => {
    const store = await mount();
    expect(lang()).toBe("en");
    act(() => store.getState().setLanguage(to));
    expect(lang()).toBe(to);
  });
});
