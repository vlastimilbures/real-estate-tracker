// @vitest-environment jsdom
//
// The left bar's language and appearance controls, expanded and collapsed, in each
// language and theme: expanded, two named groups with the current choice pressed;
// collapsed, one button each that names the current choice and the next one. Expanded,
// each group is a radio group (ADR 0291).
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppLayout } from "../AppLayout";
import { PageFrame } from "../PageFrame";
import { useUiStore, type Theme } from "../../../state/uiStore";
import { en } from "../../../i18n/en";
import { getDict, type Language } from "../../../i18n";

const LANGS: Language[] = ["en", "cs", "ru"];
const THEMES: Theme[] = ["light", "dark", "system"];

beforeEach(() => {
  act(() =>
    useUiStore.setState({
      language: "en",
      theme: "system",
      sidebarCollapsed: false,
    }),
  );
});

function footer(): HTMLElement {
  const { container } = render(
    <AppLayout>
      <PageFrame title="Dashboard">
        <p>page</p>
      </PageFrame>
    </AppLayout>,
  );
  return container.querySelector(".sidebar-foot") as HTMLElement;
}

const LABELS = { en: "EN", cs: "CS", ru: "RU" } as const;
const ICONS = {
  light: "lucide-sun",
  dark: "lucide-moon",
  system: "lucide-monitor",
} as const;
const THEME_KEYS = {
  light: "themeLight",
  dark: "themeDark",
  system: "themeSystem",
} as const;

/** The controls' names, titles, checked or pressed states and which icon each shows
 * (lucide class): `role` "radio" for a group's options, "button" for the collapsed ones. */
const buttons = (root: HTMLElement, role: "radio" | "button") =>
  within(root)
    .getAllByRole(role)
    .map((b) => ({
      text: b.textContent,
      label: b.getAttribute("aria-label"),
      title: b.getAttribute("title"),
      checked: b.getAttribute("aria-checked"),
      pressed: b.getAttribute("aria-pressed"),
      icon:
        [...(b.querySelector("svg")?.classList ?? [])].find((c) =>
          c.startsWith("lucide-"),
        ) ?? null,
    }));

describe("the left bar's language and appearance controls", () => {
  for (const collapsed of [false, true])
    for (const language of LANGS)
      for (const theme of THEMES)
        it(`${collapsed ? "collapsed" : "expanded"}, ${language}, ${theme}`, () => {
          act(() =>
            useUiStore.setState({
              language,
              theme,
              sidebarCollapsed: collapsed,
            }),
          );
          const t = getDict(language).shell;
          const foot = footer();
          expect(foot.querySelector(".foot-meta")?.textContent).toBe(t.offline);
          const themeLabel = (th: Theme) => t[THEME_KEYS[th]];
          if (!collapsed) {
            const lang = within(foot).getByRole("radiogroup", {
              name: t.language,
            });
            expect(buttons(lang, "radio")).toEqual(
              LANGS.map((l) => ({
                text: LABELS[l],
                label: null,
                title: null,
                checked: String(l === language),
                pressed: null,
                icon: null,
              })),
            );
            const look = within(foot).getByRole("radiogroup", {
              name: t.appearance,
            });
            expect(buttons(look, "radio")).toEqual(
              THEMES.map((th) => ({
                text: "",
                label: themeLabel(th),
                title: themeLabel(th),
                checked: String(th === theme),
                pressed: null,
                icon: ICONS[th],
              })),
            );
            return;
          }
          expect(within(foot).queryAllByRole("group")).toEqual([]);
          expect(within(foot).queryAllByRole("radiogroup")).toEqual([]);
          expect(within(foot).queryAllByRole("radio")).toEqual([]);
          const next = <T,>(list: readonly T[], v: T) =>
            list[(list.indexOf(v) + 1) % list.length]!;
          const [cur, nxt] = [theme, next(THEMES, theme)].map(themeLabel);
          expect(buttons(foot, "button")).toEqual([
            {
              text: LABELS[language],
              label: `${t.language}: ${LABELS[language]}. → ${LABELS[next(LANGS, language)]}`,
              title: `${t.language}: ${LABELS[language]}`,
              checked: null,
              pressed: null,
              icon: null,
            },
            {
              text: "",
              label: t.themeAria(cur!, nxt!),
              title: t.themeTitle(cur!, nxt!),
              checked: null,
              pressed: null,
              icon: ICONS[theme],
            },
          ]);
        });

  it("a segment picks its language, and another its theme", async () => {
    const user = userEvent.setup();
    const foot = footer();
    const look = within(foot).getByRole("radiogroup", {
      name: en.shell.appearance,
    });
    await user.click(
      within(look).getByRole("radio", { name: en.shell.themeDark }),
    );
    expect(useUiStore.getState().theme).toBe("dark");
    const lang = within(foot).getByRole("radiogroup", {
      name: en.shell.language,
    });
    await user.click(within(lang).getByRole("radio", { name: "CS" }));
    await vi.waitFor(() => expect(useUiStore.getState().language).toBe("cs"));
  });

  // ADR 0291: a language shows once its dictionary has loaded; the arrow key's choice
  // keeps focus in the group and lands it on the new language when it is checked.
  it("an arrow key picks the next language; focus follows once it has loaded", async () => {
    const user = userEvent.setup();
    const foot = footer();
    const lang = within(foot).getByRole("radiogroup", {
      name: en.shell.language,
    });
    within(lang).getByRole("radio", { name: "EN" }).focus();
    await user.keyboard("{ArrowRight}");
    await vi.waitFor(() => expect(useUiStore.getState().language).toBe("cs"));
    const cs = within(lang).getByRole("radio", { name: "CS" });
    await vi.waitFor(() => expect(document.activeElement).toBe(cs));
    expect(cs.getAttribute("aria-checked")).toBe("true");
    expect(
      within(lang)
        .getAllByRole("radio")
        .map((r) => r.tabIndex),
    ).toEqual([-1, 0, -1]);
  });

  it("collapsed, each button moves on to the next language and theme", async () => {
    act(() => useUiStore.setState({ sidebarCollapsed: true, theme: "light" }));
    const user = userEvent.setup();
    footer();
    await user.click(
      screen.getByTitle(
        en.shell.themeTitle(en.shell.themeLight, en.shell.themeDark),
      ),
    );
    expect(useUiStore.getState().theme).toBe("dark");
    await user.click(screen.getByTitle(`${en.shell.language}: EN`));
    await vi.waitFor(() => expect(useUiStore.getState().language).toBe("cs"));
  });
});
