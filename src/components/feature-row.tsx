import { cn } from "@/lib/utils";

export type FeatureRowProps = {
  /** Heading id, used to label the section. */
  id: string;
  title: string;
  body: React.ReactNode;
  visual: React.ReactNode;
  /** Put the visual on the left from desktop width (for alternating rows). */
  reverse?: boolean;
  className?: string;
};

/** A section with a short text block beside a large visual; stacks text-first on phones. */
export function FeatureRow({ id, title, body, visual, reverse, className }: FeatureRowProps) {
  return (
    <section
      aria-labelledby={id}
      className={cn("grid items-center gap-12 lg:grid-cols-2 lg:gap-20", className)}
    >
      <div className={cn("max-w-md", reverse && "lg:order-last")}>
        <h2 id={id} className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {title}
        </h2>
        <div className="mt-5 text-lg leading-relaxed text-pretty text-fg-2">{body}</div>
      </div>
      <div className="min-w-0">{visual}</div>
    </section>
  );
}
