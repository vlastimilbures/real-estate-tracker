// The keyboard of a roving-tabindex group: the arrow keys move one option, wrapping at
// the ends; Home and End go to the first and last. A radio group takes all four arrows
// (ADR 0291); a horizontal tab strip Left and Right only (ADR 0157, 0221).

type Steps = Readonly<Record<string, -1 | 1>>;

const HORIZONTAL: Steps = { ArrowLeft: -1, ArrowRight: 1 };
const BOTH: Steps = { ...HORIZONTAL, ArrowUp: -1, ArrowDown: 1 };

function target(
  steps: Steps,
  key: string,
  index: number,
  count: number,
): number | null {
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const step = steps[key];
  return step === undefined ? null : (index + step + count) % count;
}

/** The radio `key` moves to from `index` of `count`, or null when the key is not the group's. */
export const radioKeyTarget = (key: string, index: number, count: number) =>
  target(BOTH, key, index, count);

/** The tab `key` moves focus to from `index` of `count`, or null for any other key. */
export const tabKeyTarget = (key: string, index: number, count: number) =>
  target(HORIZONTAL, key, index, count);
