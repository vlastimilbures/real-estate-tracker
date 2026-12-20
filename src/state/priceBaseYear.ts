// The year whose prices the Real lens shows, for the lens toggle (ADR 0285).
import { usePortfolioStore } from "./portfolioStore";
import { priceBaseYear } from "../engine";

/** The year whose prices the Real lens shows (Assumptions' base date, ADR 0285), or
 *  null until the store has loaded. */
export function usePriceBaseYear(): number | null {
  const assumptions = usePortfolioStore((s) => s.assumptions);
  return assumptions ? priceBaseYear(assumptions) : null;
}
