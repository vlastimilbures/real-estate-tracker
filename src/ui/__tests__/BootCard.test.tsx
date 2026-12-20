// @vitest-environment jsdom
//
// ADR 0283 items 1–4: every startup screen is one card. Its title (still the h1) leads
// with a warning icon, the text sits in a body that scrolls, and the actions sit
// right-aligned at its foot, the primary last. Restore a backup… swaps the body for the
// confirm step in the same card, where Restore now is the danger button and the
// overwrite warning carries an icon, not a "⚠" character. The behaviour stays ADR 0153's.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BootFailure } from "../components/BootFailure";
import { usePortfolioStore } from "../../state/portfolioStore";
import { en } from "../../i18n/en";
import { cs } from "../../i18n/cs";
import { ru } from "../../i18n/ru";
import { openMemorySql } from "../../data/__tests__/betterSqlite";
import { migrate } from "../../data/migrations";
import { seedIfEmpty } from "../../data/seed";
import { exportToJson } from "../../data/backup";
import { invoke } from "@tauri-apps/api/core";

const picked = { text: "" };
vi.mocked(invoke).mockImplementation((command: string) =>
  command === "open_backup_file"
    ? Promise.resolve({ name: "portfolio-backup.json", text: picked.text })
    : Promise.resolve(),
);

const button = (name: string) => screen.getByRole("button", { name });
const card = () => screen.getByRole("alert");
const part = (selector: string) => {
  const el = card().querySelector<HTMLElement>(selector);
  expect(el).not.toBeNull();
  return el!;
};
const names = (el: HTMLElement) =>
  within(el)
    .getAllByRole("button")
    .map((b) => b.textContent);

beforeEach(async () => {
  const db = openMemorySql();
  await migrate(db);
  await seedIfEmpty(db);
  picked.text = JSON.stringify(await exportToJson(db, new Date()));
  await db.execute(
    "UPDATE leases SET monthly_rent = 'abc' WHERE id = (SELECT id FROM leases ORDER BY id LIMIT 1)",
  );
  await act(() => usePortfolioStore.getState().init(async () => db));
});

describe("the startup error card (ADR 0283 items 1, 4)", () => {
  it("is the alert: an h1 title with an icon, a body, then the actions", () => {
    render(<BootFailure />);
    expect(card().classList).toContain("error-screen");
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toBe(en.app.dbErrorEyebrow);
    expect(card().firstElementChild).toBe(h1);
    expect(h1.querySelector("svg")).not.toBeNull();
    expect(part(".error-screen-body").textContent).toContain(
      en.dataErrors.logHint,
    );
    expect(part(".error-screen-body").textContent).toContain(
      en.boot.nextRowInvalid,
    );
  });

  it("puts Show data folder first and the primary Restore a backup… last", () => {
    render(<BootFailure />);
    const actions = part(".error-screen-actions");
    expect(names(actions)).toEqual([
      en.boot.showDataFolder,
      en.boot.restoreBackup,
    ]);
    expect(button(en.boot.restoreBackup).classList).toContain("primary");
    expect(button(en.boot.showDataFolder).classList).not.toContain("primary");
  });

  it("after a restore here, the same card says so, Continue last", async () => {
    render(<BootFailure />);
    await userEvent.click(button(en.boot.restoreBackup));
    await userEvent.click(button(en.backup.restoreNow));
    expect(card().classList).toContain("error-screen");
    // The screen-reader title is the main landmark's first child, outside the alert.
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.className).toBe("sr-only");
    expect(card().contains(h1)).toBe(false);
    expect(screen.getByRole("main").firstElementChild).toBe(h1);
    expect(part(".error-screen-body").textContent).toMatch(
      /portfolio-before-restore-.*\.json/,
    );
    expect(names(part(".error-screen-actions"))).toEqual([
      en.boot.showDataFolder,
      en.boot.continue,
    ]);
  });
});

describe("the confirm step in the card (ADR 0283 items 2, 3)", () => {
  it("replaces the body in the same card, under the same h1", async () => {
    render(<BootFailure />);
    const before = card();
    await userEvent.click(button(en.boot.restoreBackup));
    expect(card()).toBe(before);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      en.app.dbErrorEyebrow,
    );
    expect(card().textContent).not.toContain(en.boot.nextRowInvalid);
    expect(part(".restore-confirm-body").textContent).toContain(
      en.backup.restoreFrom("portfolio-backup.json"),
    );
  });

  it("ends with Cancel, then Restore now as the danger button", async () => {
    render(<BootFailure />);
    await userEvent.click(button(en.boot.restoreBackup));
    const actions = part(".restore-confirm-actions");
    expect(names(actions)).toEqual([en.common.cancel, en.backup.restoreNow]);
    expect([...button(en.backup.restoreNow).classList]).toEqual([
      "btn",
      "danger",
      "filled",
    ]);
  });

  it("its scrolling body is a named region keyboard users can Tab to", async () => {
    render(<BootFailure />);
    await userEvent.click(button(en.boot.restoreBackup));
    const body = part(".restore-confirm-body");
    expect(body.getAttribute("role")).toBe("region");
    expect(body.tabIndex).toBe(0);
    expect(
      screen.getByRole("region", {
        name: en.backup.restoreFrom("portfolio-backup.json"),
      }),
    ).toBe(body);
  });

  it("keeps the overwrite warning in the footer, right above the buttons", async () => {
    render(<BootFailure />);
    await userEvent.click(button(en.boot.restoreBackup));
    const warning = part(".restore-warning");
    expect(warning.closest(".restore-confirm-body")).toBeNull();
    expect(warning.nextElementSibling).toBe(part(".restore-confirm-actions"));
  });

  it("marks the overwrite warning with an icon, not a character", async () => {
    render(<BootFailure />);
    await userEvent.click(button(en.boot.restoreBackup));
    const warning = part(".restore-warning");
    expect(warning.textContent).toBe(en.backup.restoreWarning);
    expect(warning.querySelector("svg")).not.toBeNull();
  });
});

describe("the overwrite warning's text (ADR 0283 item 2, wording log)", () => {
  it.each([
    ["en", en],
    ["cs", cs],
    ["ru", ru],
  ])("%s has no warning character", (_lang, dict) => {
    expect(dict.backup.restoreWarning).not.toContain("⚠");
    expect(dict.backup.restoreWarning).toBe(dict.backup.restoreWarning.trim());
  });
});
