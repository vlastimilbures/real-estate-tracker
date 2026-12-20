import { useEffect } from "react";
import { usePortfolioStore } from "../../state/portfolioStore";
import { useUiStore } from "../../state/uiStore";
import { onMenuEvent, setMenuLabels } from "../../state/platform";
import { isTauri } from "../../lib/tauri";
import { modalOpen } from "../layers";
import { MENU_EVENTS, menuLabels, menuRoute } from "../model/menu";
import { useT } from "./useT";

/**
 * The bridge to the native menu: App ▸ About…, View ▸ page (⌘1–⌘5), File ▸ New
 * Property… (⌘N), Settings… (⌘,), and the File, View and Help items of ADR 0291. Ignored while a dialog is open, so a menu key
 * never leaves a form behind or stacks About over it (ADR 0157). They are also ignored while
 * the app is not ready (loading or an error screen), so Try again returns to the page the
 * owner was on, with no About left to pop up (ADR 0228). Guarded by the Tauri check (mirrors
 * src/data/tauriSql.ts) so browser/E2E never crash on the missing event bridge.
 */
export function useNativeMenu(): void {
  const t = useT();

  useEffect(() => {
    if (!isTauri()) return;
    // A modal dialog is open: from the layer stack, where a dropdown's list does not
    // count.
    const held = () =>
      modalOpen() || usePortfolioStore.getState().status.kind !== "ready";
    const offs = [
      onMenuEvent(MENU_EVENTS.about, () => {
        if (!held()) useUiStore.getState().openAbout();
      }),
      onMenuEvent(MENU_EVENTS.navigate, (e) => {
        const route = menuRoute(e.payload);
        if (route && !held()) useUiStore.getState().navigate(route);
      }),
      onMenuEvent(MENU_EVENTS.newProperty, () => {
        if (!held()) useUiStore.getState().requestNewProperty();
      }),
      onMenuEvent(MENU_EVENTS.settings, () => {
        if (!held()) useUiStore.getState().openSettings();
      }),
      ...fileViewHelpItems(held),
    ];
    return () => {
      for (const off of offs) void off.then((f) => f());
    };
  }, []);

  // The native menu items the app adds follow the UI language: sent at start and
  // on every language change (`t` is one dictionary object per language), and the
  // sidebar and lens items say what they will do (ADR 0291).
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const mode = useUiStore((s) => s.mode);
  useEffect(() => {
    if (isTauri()) setMenuLabels(menuLabels(t, { sidebarCollapsed, mode }));
  }, [t, sidebarCollapsed, mode]);
}

/** File ▸ Import CSV… and Export Backup…, View ▸ the sidebar and the lens, Help ▸
 *  Guide: each runs an action the app already has, the moves through the leave guard
 *  (ADR 0291). */
function fileViewHelpItems(held: () => boolean) {
  const when = (fn: () => void) => () => {
    if (!held()) fn();
  };
  const ui = () => useUiStore.getState();
  return [
    onMenuEvent(
      MENU_EVENTS.importCsv,
      when(() => ui().navigate("import")),
    ),
    onMenuEvent(
      MENU_EVENTS.exportBackup,
      when(() => ui().requestBackupExport()),
    ),
    onMenuEvent(
      MENU_EVENTS.toggleSidebar,
      when(() => ui().toggleSidebar()),
    ),
    onMenuEvent(
      MENU_EVENTS.toggleLens,
      when(() => ui().setMode(ui().mode === "real" ? "nominal" : "real")),
    ),
    onMenuEvent(
      MENU_EVENTS.guide,
      when(() => ui().navigate("guide")),
    ),
  ];
}
