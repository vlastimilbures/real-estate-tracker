// The app's buttons: one look per role (ADR 0201), and a segmented choice.
import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { LucideIcon } from "lucide-react";
import { cx } from "../../lib/cx";
import { radioKeyTarget } from "../model/rovingKeys";

/**
 * A segmented choice: a radio group, one radio per option (ADR 0291). Only the checked
 * option is a tab stop; the arrow keys select the next option, wrapping, and Home and
 * End the ends. Focus follows the checked option, so a change the caller refuses leaves
 * it where it was. An option with an icon shows only the icon, its label as the radio's
 * name and tooltip; `className` adds to "segmented". An option's `suffix` follows its
 * label in a top-bar `.narrow-hide` span: hidden in a narrow window, still in the name.
 * Its `onClass` styles it while it is checked (ADR 0285).
 */
export function SegmentedToggle<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
  className?: string | undefined;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const checked = options.findIndex((o) => o.value === value);
  // Focus follows the checked option once the change lands (a language waits for its
  // dictionary); while it is pending or refused, focus stays put.
  useLayoutEffect(() => {
    if (refs.current.some((r) => r !== null && r === document.activeElement))
      refs.current[checked]?.focus();
  }, [checked]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const focused = refs.current.findIndex((r) => r === document.activeElement);
    const at = focused >= 0 ? focused : Math.max(checked, 0);
    const to = radioKeyTarget(e.key, at, options.length);
    const next = to === null ? undefined : options[to];
    if (next === undefined) return;
    e.preventDefault();
    if (next.value !== value) onChange(next.value);
  };
  return (
    <div
      className={cx("segmented", className)}
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
    >
      {options.map(({ value: v, label, icon: Icon, suffix, onClass }, i) => (
        <button
          key={v}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          className={v === value ? cx("on", onClass) : ""}
          aria-checked={v === value}
          tabIndex={v === value ? 0 : -1}
          title={Icon && label}
          aria-label={Icon && label}
          onClick={() => onChange(v)}
        >
          {Icon ? <Icon size={16} /> : label}
          {suffix && (
            <>
              {" "}
              <span className="narrow-hide">{suffix}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}

type SegmentOption<T extends string> = {
  value: T;
  label: string;
  icon?: LucideIcon | undefined;
  suffix?: string | undefined;
  onClass?: string | undefined;
};

/**
 * Button roles (ADR 0201): one rule per role, so the same action looks the same
 * everywhere.
 *
 * - The page's one main action (top bar): primary, with an icon; "Add …" for creating.
 * - Add in a panel head or a row list: default, size "sm", Plus icon, "Add …" in full.
 * - Submit in a form or modal: primary, right-most.
 * - Cancel / Discard in a form or modal: ghost, left of submit.
 * - Other page or panel actions: default.
 * - Destructive confirm: ConfirmRow (ADR 0143), or a modal's default Cancel beside its
 *   danger button.
 *
 * At most one primary is visible per region: the top bar, an open form, a modal. Row
 * actions are `RowAction` (ADR 0199).
 */
export function Button({
  children,
  variant = "default",
  size,
  icon: Icon,
  type = "button",
  className,
  ...rest
}: {
  children: ReactNode;
  variant?: "default" | "primary" | "danger" | "ghost" | undefined;
  size?: "sm" | undefined;
  icon?: LucideIcon | undefined;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  // `className` adds a modifier, such as `filled` on a danger button (ADR 0290).
  const cls = cx("btn", variant !== "default" && variant, size, className);
  return (
    // type defaults to "button" so only an explicit type="submit" submits a form.
    <button className={cls} type={type} {...rest}>
      {Icon && <Icon size={14} strokeWidth={1.75} />}
      {children}
    </button>
  );
}
