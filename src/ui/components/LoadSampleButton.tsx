// "Load sample portfolio" on an empty page (ADR 0283 item 6): the Settings → Backup action
// (ADR 0112), offered where an owner who cleared the sample looks for it.
import { useEffect, useRef } from "react";
import { usePortfolioStore } from "../../state/portfolioStore";
import { useLoadSample } from "../hooks/useLoadSample";
import { pageTitle, pressed } from "../hooks/useBusyFocus";
import { focusLost } from "../focus";
import { useT } from "../hooks/useT";
import { Button } from "./Button";

/** A ghost button while the portfolio has no property, else nothing. */
export function LoadSampleButton() {
  const t = useT();
  const empty = usePortfolioStore((s) => s.portfolio?.properties.length === 0);
  // Whole-database work in progress waits, as in Settings (ADR 0154).
  const queued = usePortfolioStore((s) => s.replacing > 0);
  const sample = useLoadSample(pressed);
  // A load that succeeds removes the empty state, this button with it, before the busy
  // flag turns false: once a load has started, the page title takes focus that was lost
  // when the button left (ADR 0248 §3). A failed load keeps the button, and the busy
  // flag's own rule returns focus to it.
  const started = useRef(false);
  useEffect(
    () => () => {
      if (started.current && focusLost()) pageTitle()?.focus();
    },
    [],
  );
  if (!empty) return null;
  return (
    <Button
      variant="ghost"
      onClick={() => {
        started.current = true;
        void sample.load();
      }}
      disabled={sample.loading || queued}
    >
      {sample.loading ? t.sample.loading : t.sample.loadAction}
    </Button>
  );
}
