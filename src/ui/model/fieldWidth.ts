// The width cap of a field's control, by the field's kind (ADR 0281 item 4): money
// 220 px, percent / whole number / size 160 px, date 180 px (forms.css). A text field has
// no kind and keeps the full column. "fit" is not a kind's: a loan event row's select is
// as wide as its longest option (ADR 0281 item 7).
import type { FieldKind } from "./formParse";

export type FieldWidth = "money" | "short" | "date" | "fit";

const WIDTH: Readonly<Record<FieldKind, Exclude<FieldWidth, "fit">>> = {
  money: "money",
  pct: "short",
  int: "short",
  size: "short",
  date: "date",
};

/** The cap for a field of `kind`; none for a text field. */
export function fieldWidth(
  kind: FieldKind | undefined,
): FieldWidth | undefined {
  return kind ? WIDTH[kind] : undefined;
}
