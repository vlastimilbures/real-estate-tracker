// ADR 0300: the three dictionaries load with the app, so any language can be read at once,
// without a load that could be pending or fail. The module is imported fresh, as at startup.
import { expect, it, vi } from "vitest";
import { cs } from "../cs";
import { en } from "../en";
import { ru } from "../ru";

it("gives every language's dictionary as soon as the module is imported", async () => {
  vi.resetModules();
  const { getDict } = await import("../index");
  expect(getDict("en").nav.dashboard).toBe(en.nav.dashboard);
  expect(getDict("cs").nav.dashboard).toBe(cs.nav.dashboard);
  expect(getDict("ru").nav.dashboard).toBe(ru.nav.dashboard);
});
