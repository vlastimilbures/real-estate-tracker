// "Load sample portfolio" on an empty page (ADR 0283 item 6): the Settings → Backup action
// (ADR 0112), offered where an owner who cleared the sample looks for it.
import { usePortfolioStore } from "../../state/portfolioStore";
import { useLoadSample } from "../hooks/useLoadSample";
import { pressed } from "../hooks/useBusyFocus";
import { useT } from "../hooks/useT";
import { Button } from "./Button";

/** A ghost button while the portfolio has no property, else nothing. */
export function LoadSampleButton() {
  const t = useT();
  const empty = usePortfolioStore((s) => s.portfolio?.properties.length === 0);
  // Whole-database work in progress waits, as in Settings (ADR 0154).
  const queued = usePortfolioStore((s) => s.replacing > 0);
  const sample = useLoadSample(pressed);
  if (!empty) return null;
  return (
    <Button
      variant="ghost"
      onClick={() => void sample.load()}
      disabled={sample.loading || queued}
    >
      {sample.loading ? t.sample.loading : t.sample.loadAction}
    </Button>
  );
}
