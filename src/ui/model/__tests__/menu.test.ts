// UX-066 (DR-143): the native View menu sends a page name; only the five pages it lists
// are accepted.
import { describe, expect, it } from "vitest";
import { menuLabels, menuRoute } from "../menu";
import { getDict } from "../../../i18n";

describe("menuRoute", () => {
  it("accepts the View menu pages", () => {
    for (const r of [
      "dashboard",
      "properties",
      "projections",
      "scenarios",
      "import",
    ])
      expect(menuRoute(r)).toBe(r);
  });

  it("refuses anything else", () => {
    for (const r of ["property", "settings", "guide", "", null, 3, {}])
      expect(menuRoute(r)).toBeNull();
  });
});

/** The sidebar shown and the Nominal lens: the labels' start state. */
const START = { sidebarCollapsed: false, mode: "nominal" } as const;

// UX-076 (DR-155): the labels the webview sends for the native menu items.
describe("menuLabels", () => {
  it("labels our items in each UI language", () => {
    expect(menuLabels(getDict("en"), START)).toEqual({
      about: "About Real Estate Tracker",
      settings: "Settings…",
      newProperty: "New Property…",
      importCsv: "Import CSV…",
      exportBackup: "Export Backup…",
      sidebar: "Hide Sidebar",
      lens: "Show Real Values",
      guide: "Real Estate Tracker Guide",
      pages: {
        dashboard: "Dashboard",
        properties: "Properties",
        projections: "Projections",
        scenarios: "Scenarios",
        import: "Import",
      },
    });
    expect(menuLabels(getDict("cs"), START)).toMatchObject({
      about: "O aplikaci Real Estate Tracker",
      settings: "Nastavení…",
      newProperty: "Nová nemovitost…",
      importCsv: "Importovat CSV…",
      exportBackup: "Exportovat zálohu…",
      sidebar: "Skrýt boční panel",
      lens: "Zobrazit reálné hodnoty",
      guide: "Průvodce aplikací Real Estate Tracker",
      pages: { dashboard: "Přehled", scenarios: "Scénáře" },
    });
    expect(menuLabels(getDict("ru"), START)).toMatchObject({
      about: "О программе Real Estate Tracker",
      settings: "Настройки…",
      newProperty: "Новый объект…",
      importCsv: "Импортировать CSV…",
      exportBackup: "Экспортировать резервную копию…",
      sidebar: "Скрыть боковую панель",
      lens: "Показать реальные значения",
      guide: "Справка Real Estate Tracker",
      pages: { dashboard: "Обзор", import: "Импорт" },
    });
  });

  it("covers exactly the View menu pages", () => {
    for (const lang of ["en", "cs", "ru"] as const)
      expect(Object.keys(menuLabels(getDict(lang), START).pages)).toEqual([
        "dashboard",
        "properties",
        "projections",
        "scenarios",
        "import",
      ]);
  });
});

// ADR 0291: View ▸ sidebar and lens items name what they will do, so they follow the state.
describe("menuLabels follow the sidebar and the lens (ADR 0291)", () => {
  const cases = [
    ["en", "Show Sidebar", "Show Nominal Values"],
    ["cs", "Zobrazit boční panel", "Zobrazit nominální hodnoty"],
    ["ru", "Показать боковую панель", "Показать номинальные значения"],
  ] as const;
  for (const [lang, sidebar, lens] of cases)
    it(`${lang}: collapsed and Real`, () => {
      const t = getDict(lang);
      expect(
        menuLabels(t, { sidebarCollapsed: true, mode: "real" }),
      ).toMatchObject({ sidebar, lens });
      expect(menuLabels(t, START)).toMatchObject({
        sidebar: t.menu.hideSidebar,
        lens: t.menu.showReal,
      });
    });
});
