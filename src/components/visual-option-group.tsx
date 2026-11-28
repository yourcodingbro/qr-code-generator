"use client";

import { Check } from "lucide-react";
import { RadioGroup } from "radix-ui";

import { cn } from "@/lib/utils";

export type VisualOption<T extends string> = {
  value: T;
  /** Accessible name of the option (aria-label). */
  label: string;
  /** Short name shown as tooltip and to screen readers. */
  name: string;
  /** The visual shown in the tile. */
  visual: React.ReactNode;
};

/**
 * Single-choice group of visual tiles (Radix radio group): arrow keys move,
 * Space selects, the selected tile gets a border, background and check mark.
 */
export function VisualOptionGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly VisualOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(v) => onChange(v as T)}
      className="flex flex-wrap items-center gap-3"
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          aria-label={option.label}
          title={option.name}
          className={cn(
            "group relative flex size-20 flex-col items-center justify-center gap-2 rounded-lg border bg-background/40 px-3 py-4 text-muted-foreground transition-colors outline-none",
            "hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/60",
            "data-[state=checked]:border-primary data-[state=checked]:bg-primary/15 data-[state=checked]:text-foreground",
          )}
        >
          <span className="size-10 shrink-0">{option.visual}</span>
          <span className="sr-only">{option.name}</span>
          <RadioGroup.Indicator className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow">
            <Check className="size-3.5" aria-hidden />
          </RadioGroup.Indicator>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
