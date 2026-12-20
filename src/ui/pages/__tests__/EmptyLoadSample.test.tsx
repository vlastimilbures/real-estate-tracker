// @vitest-environment jsdom
//
// ADR 0283 item 6: the empty Dashboard and the empty Properties page offer "Load sample
// portfolio" beside Add property and Import CSV. It runs the store's loadSample exactly
// as Settings → Backup does (ADR 0112): the same toast on success, the same failure
// text on a refusal. Item 5: the Getting started steps are links with a chevron, still
// buttons.
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dashboard } from "../Dashboard";
import { Properties } from "../Properties";
import { ToastRegion } from "../../components/OutcomeRegions";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { SampleNotEmptyError } from "../../../data/errors";
import { portfolio } from "../../../engine/__tests__/support/seed";
import { en } from "../../../i18n/en";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { failure, success } from "../../../__tests__/support/result";

const EMPTY = {
  properties: [],
  mortgages: [],
  valuations: [],
  leases: [],
  holdingCosts: [],
};

const loadButton = () =>
  screen.getByRole("button", { name: en.sample.loadAction });

const show = (page: ReactElement) =>
  renderWithPortfolio(
    <>
      {page}
      <ToastRegion />
    </>,
    { portfolio: EMPTY },
  );

beforeEach(() => {
  act(() => usePortfolioStore.setState({ loadSample: vi.fn() }));
});

describe.each([
  ["Dashboard", <Dashboard key="d" />],
  ["Properties", <Properties key="p" />],
])("empty %s: Load sample portfolio (ADR 0283 item 6)", (_name, page) => {
  it("is the third action, a ghost button after Add property and Import CSV", () => {
    show(page);
    const row = loadButton().parentElement!;
    expect(
      within(row)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual([
      en.properties.addProperty,
      en.common.importCsv,
      en.sample.loadAction,
    ]);
    expect(loadButton().classList).toContain("ghost");
  });

  it("loads the sample and confirms, as Settings does", async () => {
    const loadSample = vi.fn(() => {
      usePortfolioStore.setState({
        portfolio,
        sample: { active: true, dismissed: false },
      });
      return Promise.resolve(success(undefined));
    });
    act(() => usePortfolioStore.setState({ loadSample }));
    show(page);
    await userEvent.click(loadButton());
    expect(loadSample).toHaveBeenCalledOnce();
    expect(screen.getByText(en.sample.loaded)).toBeTruthy();
  });

  it("after a keyboard load, focus goes to the page title (ADR 0248 §3)", async () => {
    const loadSample = vi.fn(() => {
      usePortfolioStore.setState({
        portfolio,
        sample: { active: true, dismissed: false },
      });
      return Promise.resolve(success(undefined));
    });
    act(() => usePortfolioStore.setState({ loadSample }));
    show(page);
    loadButton().focus();
    await userEvent.keyboard("{Enter}");
    expect(loadSample).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(
      document.querySelector(".topbar .page-title"),
    );
  });

  it("shows the same refusal as Settings", async () => {
    const loadSample = vi.fn(() =>
      Promise.resolve(failure(new SampleNotEmptyError())),
    );
    act(() => usePortfolioStore.setState({ loadSample }));
    show(page);
    await userEvent.click(loadButton());
    expect(screen.getByText(en.sample.errNotEmpty)).toBeTruthy();
  });
});

describe("Getting started steps (ADR 0283 item 5)", () => {
  it("are buttons styled as links, each with a trailing chevron", () => {
    show(<Dashboard />);
    const list = screen.getByRole("list");
    const steps = within(list).getAllByRole("button");
    expect(steps).toHaveLength(5);
    for (const step of steps) {
      expect(step.className).toBe("step-link");
      expect(step.lastElementChild?.tagName.toLowerCase()).toBe("svg");
    }
  });
});
