// Load the sample into the empty portfolio (ADR 0112), shared by Settings → Backup and the
// empty Dashboard and Properties pages (ADR 0283 item 6): the same busy flag, toast and
// failure notice wherever it starts.
import { usePortfolioStore } from "../../state/portfolioStore";
import { useUiStore } from "../../state/uiStore";
import { useBusyFocus, type BusyFocusTarget } from "./useBusyFocus";
import { useToast } from "./useToast";
import { useT } from "./useT";

/** `loading` while the sample loads; `load` runs it. `focusAfter` says where focus goes
 *  once it ends (ADR 0248). */
export function useLoadSample(focusAfter: BusyFocusTarget) {
  const t = useT();
  const loadSample = usePortfolioStore((s) => s.loadSample);
  const [loading, setLoading] = useBusyFocus(focusAfter);
  const { showToast } = useToast();
  const setFailure = useUiStore((s) => s.setFailure);
  const dismissFailure = useUiStore((s) => s.dismissFailure);

  async function load() {
    setLoading(true);
    dismissFailure();
    try {
      const loaded = await loadSample();
      if (loaded.ok) showToast(t.sample.loaded);
      else setFailure("loadSample", loaded.error);
    } finally {
      setLoading(false);
    }
  }

  return { loading, load };
}
