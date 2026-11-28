import { Card } from "@yourcodingbro/components";

import { cn } from "@/lib/utils";

export type MetricTileProps = {
  label: string;
  /** Already formatted for display (locale-aware number, currency, …). */
  value: string;
  /** Optional one-line explanation of what is counted. */
  hint?: string;
  icon?: React.ReactNode;
  className?: string;
};

/** A single headline number with its label, on a YCB card. */
export function MetricTile({ label, value, hint, icon, className }: MetricTileProps) {
  return (
    <Card
      // Local override of the kit Card: no gradient border; surface + soft shadow, and a
      // thin border token only in dark mode, where the shadow alone gives too little contrast.
      className={cn(
        "gap-1.5 border-0 bg-surface bg-none px-5 py-5 shadow-[0_10px_30px_-12px_rgb(2_8_23/0.35)] dark:border dark:border-border",
        className,
      )}
    >
      <p className="flex items-center gap-2 text-sm text-fg-3">
        {icon}
        {label}
      </p>
      <p className="text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="text-xs text-fg-3">{hint}</p>}
    </Card>
  );
}
