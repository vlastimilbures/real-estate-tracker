// @vitest-environment jsdom
//
// The left bar's language and appearance controls, expanded and collapsed, in each
// language and theme: expanded, two named groups with the current choice pressed;
// collapsed, one button each that names the current choice and the next one.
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

/** The buttons' names, titles, pressed states and which icon each shows (lucide class). */
const buttons = (root: HTMLElement) =>
  within(root)
    .getAllByRole("button")
    .map((b) => ({
      text: b.textContent,
      label: b.getAttribute("aria-label"),
      title: b.getAttribute("title"),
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
            const lang = within(foot).getByRole("group", { name: t.language });
            expect(buttons(lang)).toEqual(
              LANGS.map((l) => ({
                text: LABELS[l],
                label: null,
                title: null,
                pressed: String(l === language),
                icon: null,
              })),
            );
            const look = within(foot).getByRole("group", {
              name: t.appearance,
            });
            expect(buttons(look)).toEqual(
              THEMES.map((th) => ({
                text: "",
                label: themeLabel(th),
                title: themeLabel(th),
                pressed: String(th === theme),
                icon: ICONS[th],
              })),
            );
            return;
          }
          expect(within(foot).queryAllByRole("group")).toEqual([]);
          const next = <T,>(list: readonly T[], v: T) =>
            list[(list.indexOf(v) + 1) % list.length]!;
          const [cur, nxt] = [theme, next(THEMES, theme)].map(themeLabel);
          expect(buttons(foot)).toEqual([
            {
              text: LABELS[language],
              label: `${t.language}: ${LABELS[language]}. → ${LABELS[next(LANGS, language)]}`,
              title: `${t.language}: ${LABELS[language]}`,
              pressed: null,
              icon: null,
            },
            {
              text: "",
              label: t.themeAria(cur!, nxt!),
              title: t.themeTitle(cur!, nxt!),
              pressed: null,
              icon: ICONS[theme],
            },
          ]);
        });

  it("a segment picks its language, and another its theme", async () => {
    const user = userEvent.setup();
    const foot = footer();
    const look = within(foot).getByRole("group", { name: en.shell.appearance });
    await user.click(
      within(look).getByRole("button", { name: en.shell.themeDark }),
    );
    expect(useUiStore.getState().theme).toBe("dark");
    const lang = within(foot).getByRole("group", { name: en.shell.language });
    await user.click(within(lang).getByRole("button", { name: "CS" }));
    await vi.waitFor(() => expect(useUiStore.getState().language).toBe("cs"));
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
