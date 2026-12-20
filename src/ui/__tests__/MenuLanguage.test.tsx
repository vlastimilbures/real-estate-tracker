// @vitest-environment jsdom
//
// UX-076 (DR-155): App sends the native menu labels in the UI language at start and on
// every language change; outside Tauri (browser, E2E) it sends nothing.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { App } from "../App";
import { usePortfolioStore } from "../../state/portfolioStore";
import { useUiStore } from "../../state/uiStore";
import { getDict } from "../../i18n";
import { menuLabels } from "../model/menu";
import { invoke as tauriInvoke } from "@tauri-apps/api/core";

const invoke = vi.mocked(tauriInvoke);
invoke.mockResolvedValue(undefined);
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => undefined),
}));

const sent = () =>
  invoke.mock.calls.filter(([cmd]) => cmd === "set_menu_labels");

/** The sidebar shown and the Nominal lens. */
const START = { sidebarCollapsed: false, mode: "nominal" } as const;

beforeEach(() => {
  invoke.mockClear();
  act(() => {
    useUiStore.setState({ ...START, language: "en" });
    // The error screen keeps the render small; the menu bridge is mounted regardless.
    usePortfolioStore.setState({
      status: {
        kind: "startupFailed",
        error: { kind: "other", message: "x" },
        startup: null,
      },
      init: async () => {},
    } as never);
  });
});

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  document.body.innerHTML = "";
});

describe("native menu language (UX-076)", () => {
  it("sends the labels at start and when the language changes", async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    render(<App />);
    await act(async () => {});
    expect(sent()).toEqual([
      ["set_menu_labels", { labels: menuLabels(getDict("en"), START) }],
    ]);

    act(() => useUiStore.getState().setLanguage("cs"));
    await act(async () => {});
    expect(sent().at(-1)).toEqual([
      "set_menu_labels",
      { labels: menuLabels(getDict("cs"), START) },
    ]);
  });

  // ADR 0291: the sidebar and lens items name what they will do, so the labels are sent
  // again when either changes.
  it("sends them again when the sidebar or the lens changes", async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    render(<App />);
    await act(async () => {});
    act(() => useUiStore.getState().toggleSidebar());
    await act(async () => {});
    expect(sent().at(-1)).toEqual([
      "set_menu_labels",
      {
        labels: menuLabels(getDict("en"), { ...START, sidebarCollapsed: true }),
      },
    ]);
    act(() => useUiStore.getState().setMode("real"));
    await act(async () => {});
    expect(sent().at(-1)).toEqual([
      "set_menu_labels",
      {
        labels: menuLabels(getDict("en"), {
          sidebarCollapsed: true,
          mode: "real",
        }),
      },
    ]);
  });

  it("sends nothing outside the desktop app", async () => {
    render(<App />);
    await act(async () => {});
    expect(sent()).toEqual([]);
  });
});
