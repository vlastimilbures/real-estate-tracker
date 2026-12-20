// The keyboard of a radio group (ADR 0291): Left/Up and Right/Down move the choice one
// option, wrapping at the ends; Home and End go to the first and last option.

const STEPS: Readonly<Record<string, -1 | 1>> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
};

/** The option `key` moves to from `index` of `count`, or null when the key is not the group's. */
export function radioKeyTarget(
  key: string,
  index: number,
  count: number,
): number | null {
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const step = STEPS[key];
  return step === undefined ? null : (index + step + count) % count;
}
