// @vitest-environment jsdom
//
// ADR 0286: Property detail's two charts mark an as-of year after year 0; today, neither.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { render } from "@testing-library/react";
import { edate, type IsoDate } from "../../../engine";
import { assumptions, portfolio } from "../../../engine/__tests__/support/seed";
import { getEngineModel } from "../../../state/engineModel";
import { en } from "../../../i18n/en";
import {
  propertyDetailView,
  splitResult,
} from "../../model/propertyDetailView";
import { PropertySnapshotTiles } from "../propertyDetail/PropertySnapshotTiles";
import {
  stubChartBox,
  stubResizeObserver,
} from "../../../__tests__/support/dom";

let restoreBox: () => void;
beforeAll(() => {
  // Recharts needs a ResizeObserver and a measured box to draw; jsdom has neither.
  stubResizeObserver();
  restoreBox = stubChartBox();
});
afterAll(() => restoreBox());

const property = portfolio.properties[0]!;

function bodyAt(asOf: IsoDate, isToday: boolean) {
  const { out } = splitResult(
    getEngineModel(portfolio, assumptions).property(property.id, asOf),
  );
  return propertyDetailView({
    out,
    property,
    portfolio,
    assumptions,
    mortgages: portfolio.mortgages.filter((m) => m.propertyId === property.id),
    mode: "nominal",
    view: { date: asOf, isToday },
    t: en,
  }).body!;
}

function markersAt(asOf: IsoDate, isToday: boolean) {
  const body = bodyAt(asOf, isToday);
  const { container } = render(
    <PropertySnapshotTiles
      s={body.tiles}
      chartRows={body.chartRows}
      modeWord={body.modeWord}
      basis={body.basis}
      markers={body.markers}
      markerHeading={body.markerHeading}
      asOfYear={body.asOfYear}
    />,
  );
  return [
    ...container.querySelectorAll(".recharts-reference-line.asof-marker"),
  ].map((m) => m.textContent);
}

describe("Property detail's as-of marker (ADR 0286)", () => {
  it("+5 years: both charts, labelled with that year", () => {
    const year = String(assumptions.baseDate.getUTCFullYear() + 5);
    expect(markersAt(edate(assumptions.baseDate, 60), false)).toEqual([
      year,
      year,
    ]);
  });

  it("today: neither", () => {
    expect(markersAt(assumptions.baseDate, true)).toEqual([]);
  });
});
