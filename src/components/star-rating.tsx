"use client";

import { Star } from "lucide-react";
import { useId } from "react";

import { cn } from "@/lib/utils";

export type StarRatingProps = {
  /** Visible group label (the fieldset's legend). */
  legend: string;
  /** 1–5, or 0 for "not rated yet". */
  value: number;
  onChange: (value: number) => void;
  /** Accessible name of each option, e.g. (3) => "3 csillag az 5-ből". */
  optionLabel: (value: number) => string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
};

/**
 * 1–5 star rating (not in @yourcodingbro/components; kit candidate). A native radio
 * group under the stars: arrow keys move and select, Tab enters and leaves the group,
 * screen readers announce "n csillag az 5-ből", and it works without JavaScript styling.
 */
export function StarRating({
  legend,
  value,
  onChange,
  optionLabel,
  name,
  required,
  disabled,
  invalid,
  describedBy,
}: StarRatingProps) {
  const generated = useId();
  const group = name ?? generated;

  return (
    <fieldset
      className="grid gap-2"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      disabled={disabled}
    >
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => {
          const id = `${group}-${n}`;
          const filled = n <= value;
          return (
            <div key={n}>
              <input
                id={id}
                type="radio"
                name={group}
                value={n}
                checked={value === n}
                onChange={() => onChange(n)}
                required={required}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                className={cn(
                  "grid size-12 cursor-pointer place-items-center rounded-xl border border-transparent transition-colors",
                  "peer-focus-visible:ring-3 peer-focus-visible:ring-ring/60 hover:bg-elevated",
                  "peer-disabled:cursor-not-allowed peer-disabled:opacity-60",
                  invalid && "border-destructive/50",
                )}
              >
                <Star
                  aria-hidden
                  className={cn(
                    "size-8 transition-colors",
                    filled ? "fill-amber-400 text-amber-400" : "text-fg-3",
                  )}
                />
                <span className="sr-only">{optionLabel(n)}</span>
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
