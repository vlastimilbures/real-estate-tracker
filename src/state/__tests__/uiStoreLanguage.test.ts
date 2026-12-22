// @vitest-environment jsdom
//
// ADR 0300: a language switch applies at once and is saved; startup shows the saved language.
// Each test imports the store fresh, as at startup.
import { beforeEach, describe, expect, it, vi } from "vitest";

async function freshStore() {
  vi.resetModules();
  return (await import("../uiStore")).useUiStore;
}

beforeEach(() => localStorage.clear());

describe("the UI language (ADR 0300)", () => {
  it.each(["cs", "ru"] as const)(
    "switches to %s in the same call and saves it",
    async (to) => {
      const store = await freshStore();
      expect(store.getState().language).toBe("en");
      store.getState().setLanguage(to);
      expect(store.getState().language).toBe(to);
      expect(localStorage.getItem("ui.language")).toBe(to);
    },
  );

  it("ends on the last of two quick choices", async () => {
    const store = await freshStore();
    store.getState().setLanguage("ru");
    store.getState().setLanguage("cs");
    expect(store.getState().language).toBe("cs");
    expect(localStorage.getItem("ui.language")).toBe("cs");
  });

  it("starts in the saved language", async () => {
    localStorage.setItem("ui.language", "ru");
    const store = await freshStore();
    expect(store.getState().language).toBe("ru");
  });
});
