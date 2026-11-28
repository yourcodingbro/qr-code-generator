import { cn } from "@/lib/utils";

export type ProductFrameProps = {
  /** What the framed UI shows, e.g. "Az irányítópult". */
  label: string;
  /** Short qualifier shown next to the label, e.g. "Mintaadatok" for sample data. */
  note?: string;
  children: React.ReactNode;
  className?: string;
};

/** Frames a live piece of product UI on a marketing page, with a visible label. */
export function ProductFrame({ label, note, children, className }: ProductFrameProps) {
  return (
    <figure
      className={cn(
        "overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_24px_80px_-32px_rgb(37_99_235/0.45)]",
        className,
      )}
    >
      <figcaption className="flex items-center justify-between gap-3 border-b border-line bg-elevated/60 px-4 py-2.5 text-xs">
        <span className="flex items-center gap-2 font-medium text-fg-2">
          <span aria-hidden className="flex gap-1">
            <span className="size-2 rounded-full bg-line" />
            <span className="size-2 rounded-full bg-line" />
            <span className="size-2 rounded-full bg-line" />
          </span>
          {label}
        </span>
        {note && <span className="text-fg-3">{note}</span>}
      </figcaption>
      <div className="p-4 sm:p-5">{children}</div>
    </figure>
  );
}
