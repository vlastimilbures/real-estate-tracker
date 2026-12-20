// @vitest-environment jsdom
//
// ADR 0285: with Real selected, the lens segment names the year whose prices it shows
// (Assumptions' base date) and takes the brass wash; with Nominal selected it reads
// "Real" as before. A radio's name is its text (ADR 0291); the year suffix gives way in a narrow window but stays in the name.
import { describe, it, expect, beforeEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import { PageFrame } from "../PageFrame";
import { useUiStore } from "../../../state/uiStore";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { isoDate } from "../../../engine";
import { getDict, type Language } from "../../../i18n";
import { portfolio, assumptions } from "../../../engine/__tests__/support/seed";

const NAMES = {
  en: "Real · 2026 prices",
  cs: "Reálné · ceny 2026",
  ru: "Реальные · цены 2026",
} as const;

function lens(language: Language, mode: "nominal" | "real") {
  act(() => useUiStore.setState({ language, mode }));
  render(
    <PageFrame title="Dashboard">
      <p>page</p>
    </PageFrame>,
  );
  const group = screen.getByRole("radiogroup", {
    name: getDict(language).shell.nominalOrReal,
  });
  return within(group).getAllByRole("radio");
}

beforeEach(() => {
  act(() => usePortfolioStore.setState({ portfolio, assumptions }));
});

describe("the Real segment names its price base year (ADR 0285)", () => {
  for (const language of ["en", "cs", "ru"] as const) {
    it(`${language}: Real selected reads the base date's year`, () => {
      const [nominal, real] = lens(language, "real");
      expect(real.textContent).toBe(NAMES[language]);
      expect(
        screen.getByRole("radio", { name: NAMES[language], checked: true }),
      ).toBe(real);
      expect(real.getAttribute("aria-checked")).toBe("true");
      expect([...real.classList]).toEqual(["on", "lens-real"]);
      expect(nominal.textContent).toBe(getDict(language).common.nominal);
      expect(nominal.className).toBe("");
    });

    it(`${language}: Nominal selected reads the plain word`, () => {
      const [, real] = lens(language, "nominal");
      expect(real.textContent).toBe(getDict(language).common.real);
      expect(real.className).toBe("");
    });
  }

  it("the year suffix is the part a narrow window hides", () => {
    const [, real] = lens("en", "real");
    expect(real.querySelector(".narrow-hide")?.textContent).toBe(
      "· 2026 prices",
    );
    expect(real.firstChild?.textContent).toBe("Real");
  });

  it("follows the base date", () => {
    act(() =>
      usePortfolioStore.setState({
        assumptions: { ...assumptions, baseDate: isoDate("2025-12-31") },
      }),
    );
    const [, real] = lens("en", "real");
    expect(real.textContent).toBe("Real · 2025 prices");
  });

  it("reads the plain word before the data has loaded", () => {
    act(() => usePortfolioStore.setState({ assumptions: null }));
    const [, real] = lens("en", "real");
    expect(real.textContent).toBe("Real");
  });
});
