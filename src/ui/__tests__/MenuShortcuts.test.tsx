// @vitest-environment jsdom
//
// UX-066 (DR-143): the native menu's New Property (⌘N) and View (⌘1–⌘5) items reach the
// webview as events; App turns them into the same navigation as the sidebar. While a
// dialog is open they do nothing (the dialog may hold unsaved input), and every item does
// nothing while the app is not ready (ADR 0228).
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import { App } from "../App";
import { Modal } from "../components/Modal";
import { en } from "../../i18n/en";
import { usePortfolioStore } from "../../state/portfolioStore";
import { useUiStore } from "../../state/uiStore";
import { assumptions, portfolio } from "../../engine/__tests__/support/seed";

type Handler = (e: { payload: unknown }) => void;
const handlers = vi.hoisted(() => new Map<string, Handler>());
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (name: string, h: Handler) => {
    handlers.set(name, h);
    // Only its own listener: StrictMode's second mount has replaced it by then.
    return () => {
      if (handlers.get(name) === h) handlers.delete(name);
    };
  }),
}));

/** The app with a modal dialog open over it (#600: the dialog layer, not only the
 *  attribute). */
function WithDialog() {
  return (
    <>
      <App />
      <Modal titleId="d" title="Dialog" onClose={() => {}} closeLabel="Close">
        Body
      </Modal>
    </>
  );
}

function emit(name: string, payload: unknown = null) {
  const h = handlers.get(name);
  if (!h) throw new Error(`no listener for ${name}`);
  act(() => h({ payload }));
}

beforeEach(() => {
  handlers.clear();
  (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
  act(() => {
    // The app is running: the page items act only then (ADR 0228).
    usePortfolioStore.setState({
      status: { kind: "ready" },
      portfolio,
      assumptions,
      init: async () => {},
    } as never);
  });
});

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  document.body.innerHTML = "";
});

describe("menu shortcuts (UX-066)", () => {
  it("View items switch pages", async () => {
    render(<App />);
    await act(async () => {});
    emit("menu://navigate", "projections");
    expect(useUiStore.getState().route).toBe("projections");
  });

  it("an unknown page is ignored", async () => {
    render(<App />);
    await act(async () => {});
    emit("menu://navigate", "settings");
    expect(useUiStore.getState().route).toBe("dashboard");
  });

  it("New Property opens the Add form on Properties", async () => {
    render(<App />);
    await act(async () => {});
    emit("menu://new-property");
    expect(useUiStore.getState().route).toBe("properties");
    // The running Properties page takes the request and opens its Add form.
    expect(
      screen.queryByRole("dialog", { name: en.propertyForm.addTitle }),
    ).not.toBeNull();
  });

  it("does nothing while a dialog is open", async () => {
    render(<WithDialog />);
    await act(async () => {});
    emit("menu://navigate", "projections");
    emit("menu://new-property");
    const s = useUiStore.getState();
    expect(s.route).toBe("dashboard");
    expect(s.request).toBeNull();
  });
});

describe("About menu item", () => {
  it("opens the About dialog", async () => {
    act(() => useUiStore.setState({ aboutOpen: false }));
    render(<App />);
    await act(async () => {});
    emit("menu://about");
    expect(useUiStore.getState().aboutOpen).toBe(true);
  });

  // #128 R5-14 (ADR 0157): like the other menu items, About waits for an open dialog.
  it("does nothing while a dialog is open", async () => {
    act(() => useUiStore.setState({ aboutOpen: false }));
    render(<WithDialog />);
    await act(async () => {});
    emit("menu://about");
    expect(useUiStore.getState().aboutOpen).toBe(false);
  });
});

// UX-074 (DR-154, ADR 0077): ⌘, follows the same rule as the other shortcuts.
describe("Settings shortcut (UX-074)", () => {
  it("opens Settings", async () => {
    render(<App />);
    await act(async () => {});
    emit("menu://settings");
    expect(useUiStore.getState().route).toBe("settings");
  });

  it("does nothing while a dialog is open", async () => {
    render(<WithDialog />);
    await act(async () => {});
    emit("menu://settings");
    expect(useUiStore.getState().route).toBe("dashboard");
  });
});

// ADR 0228: Try again returns to the page the owner was on, so the menu cannot move it
// while the error screen shows.
describe("while the error screen shows (ADR 0228)", () => {
  it("View, New Property and Settings do nothing", async () => {
    act(() =>
      usePortfolioStore.setState({
        status: { kind: "readBackFailed", refused: [] },
        error: null,
      }),
    );
    render(<App />);
    await act(async () => {});
    emit("menu://navigate", "projections");
    emit("menu://new-property");
    emit("menu://settings");
    const s = useUiStore.getState();
    expect(s.route).toBe("dashboard");
    expect(s.request).toBeNull();
  });

  it("About does nothing, so it cannot pop up after Try again", async () => {
    act(() => {
      useUiStore.setState({ aboutOpen: false });
      usePortfolioStore.setState({
        status: { kind: "readBackFailed", refused: [] },
        error: null,
      });
    });
    render(<App />);
    await act(async () => {});
    emit("menu://about");
    expect(useUiStore.getState().aboutOpen).toBe(false);
  });
});

// ADR 0291: File ▸ Import CSV… and Export Backup…, View ▸ the sidebar and the lens, Help ▸
// Guide. Each runs an action the app already has; the ones that leave the page go
// through the leave guard; none acts while a dialog is open.
describe("File, View and Help items (ADR 0291)", () => {
  /** The export the store would run: resolves as a cancelled save dialog. */
  function stubExport() {
    const exportBackup = vi.fn(async () => ({
      ok: true as const,
      value: { kind: "cancelled" as const },
    }));
    act(() => usePortfolioStore.setState({ exportBackup } as never));
    return exportBackup;
  }

  beforeEach(() =>
    act(() =>
      useUiStore.setState({
        route: "dashboard",
        request: null,
        unsavedSources: [],
        pendingLeave: null,
        sidebarCollapsed: false,
        mode: "nominal",
      }),
    ),
  );

  it("Import CSV opens the Import page and Guide the Guide", async () => {
    render(<App />);
    await act(async () => {});
    emit("menu://import-csv");
    expect(useUiStore.getState().route).toBe("import");
    emit("menu://guide");
    expect(useUiStore.getState().route).toBe("guide");
  });

  it("the sidebar item toggles the sidebar, the lens item the lens", async () => {
    render(<App />);
    await act(async () => {});
    emit("menu://toggle-sidebar");
    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
    emit("menu://toggle-sidebar");
    expect(useUiStore.getState().sidebarCollapsed).toBe(false);
    emit("menu://toggle-lens");
    expect(useUiStore.getState().mode).toBe("real");
    emit("menu://toggle-lens");
    expect(useUiStore.getState().mode).toBe("nominal");
  });

  it("Export Backup runs Settings ▸ Backup & Restore's export, once", async () => {
    const exportBackup = stubExport();
    render(<App />);
    await act(async () => {});
    emit("menu://export-backup");
    await act(async () => {});
    const s = useUiStore.getState();
    expect([s.route, s.settingsTab]).toEqual(["settings", "backup"]);
    expect(exportBackup).toHaveBeenCalledOnce();
    // The page's own button, the same handler: busy while it runs, then free again.
    expect(
      screen.getByRole("button", { name: en.backup.exportButton }),
    ).toBeTruthy();
    emit("menu://export-backup");
    await act(async () => {});
    expect(exportBackup).toHaveBeenCalledTimes(2);
  });

  /** An export that stays open (the save sheet) until `finish` is called. */
  function pendingExport() {
    let finish = () => {};
    const exportBackup = vi.fn(
      () =>
        new Promise<{ ok: true; value: { kind: "cancelled" } }>((resolve) => {
          finish = () => resolve({ ok: true, value: { kind: "cancelled" } });
        }),
    );
    act(() => usePortfolioStore.setState({ exportBackup } as never));
    return { exportBackup, finish: () => finish() };
  }

  it("a second press while the save sheet is open runs no second export", async () => {
    const { exportBackup, finish } = pendingExport();
    render(<App />);
    await act(async () => {});
    emit("menu://export-backup");
    await act(async () => {});
    emit("menu://export-backup");
    await act(async () => {});
    await act(async () => finish());
    await act(async () => {});
    expect(exportBackup).toHaveBeenCalledOnce();
  });

  it("waits for whole-database work, then exports once", async () => {
    const exportBackup = stubExport();
    act(() => usePortfolioStore.setState({ replacing: 1 }));
    render(<App />);
    await act(async () => {});
    emit("menu://export-backup");
    await act(async () => {});
    expect(exportBackup).not.toHaveBeenCalled();
    act(() => usePortfolioStore.setState({ replacing: 0 }));
    await act(async () => {});
    expect(exportBackup).toHaveBeenCalledOnce();
  });

  it("a press waiting for whole-database work is dropped by a tab switch", async () => {
    const exportBackup = stubExport();
    act(() => usePortfolioStore.setState({ replacing: 1 }));
    render(<App />);
    await act(async () => {});
    emit("menu://export-backup");
    await act(async () => {});
    act(() => useUiStore.getState().setSettingsTab("assumptions"));
    act(() => usePortfolioStore.setState({ replacing: 0 }));
    act(() => useUiStore.getState().setSettingsTab("backup"));
    await act(async () => {});
    expect(exportBackup).not.toHaveBeenCalled();
  });

  it("tabbing away and back runs no second export", async () => {
    const exportBackup = stubExport();
    render(<App />);
    await act(async () => {});
    emit("menu://export-backup");
    await act(async () => {});
    act(() => useUiStore.getState().setSettingsTab("assumptions"));
    act(() => useUiStore.getState().setSettingsTab("backup"));
    await act(async () => {});
    expect(exportBackup).toHaveBeenCalledOnce();
  });

  it("in StrictMode, one export per press", async () => {
    const exportBackup = stubExport();
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await act(async () => {});
    emit("menu://export-backup");
    await act(async () => {});
    expect(exportBackup).toHaveBeenCalledOnce();
    emit("menu://export-backup");
    await act(async () => {});
    expect(exportBackup).toHaveBeenCalledTimes(2);
  });

  it("with an unsaved form, Import, Guide and Export Backup wait for the leave guard", async () => {
    const exportBackup = stubExport();
    render(<App />);
    await act(async () => {});
    act(() => useUiStore.getState().setUnsavedChanges("form", true));
    for (const event of [
      "menu://import-csv",
      "menu://guide",
      "menu://export-backup",
    ]) {
      emit(event);
      await act(async () => {});
      expect([event, useUiStore.getState().route]).toEqual([
        event,
        "dashboard",
      ]);
      expect(useUiStore.getState().pendingLeave).not.toBeNull();
      act(() => useUiStore.getState().cancelLeave());
    }
    expect(exportBackup).not.toHaveBeenCalled();
    // Discard carries the held move out: here, the export.
    emit("menu://export-backup");
    act(() => useUiStore.getState().confirmLeave());
    await act(async () => {});
    expect(useUiStore.getState().route).toBe("settings");
    expect(exportBackup).toHaveBeenCalledOnce();
  });

  it("does nothing while a dialog is open", async () => {
    const exportBackup = stubExport();
    render(<WithDialog />);
    await act(async () => {});
    for (const event of [
      "menu://import-csv",
      "menu://export-backup",
      "menu://toggle-sidebar",
      "menu://toggle-lens",
      "menu://guide",
    ])
      emit(event);
    await act(async () => {});
    const s = useUiStore.getState();
    expect([s.route, s.sidebarCollapsed, s.mode]).toEqual([
      "dashboard",
      false,
      "nominal",
    ]);
    expect(exportBackup).not.toHaveBeenCalled();
  });
});
