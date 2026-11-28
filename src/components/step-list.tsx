import { cn } from "@/lib/utils";

export type Step = {
  title: string;
  body: string;
  /** Optional illustration shown above the step text. */
  visual?: React.ReactNode;
};

export type StepListProps = {
  steps: readonly Step[];
  className?: string;
};

/** Numbered steps, one column on phones and up to three side by side. */
export function StepList({ steps, className }: StepListProps) {
  return (
    <ol className={cn("grid gap-10 md:grid-cols-3 md:gap-8", className)}>
      {steps.map((step, i) => (
        <li key={step.title} className="flex flex-col">
          {step.visual && (
            <div className="mb-6 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface p-4">
              {step.visual}
            </div>
          )}
          <div className="grid grid-cols-[auto_1fr] gap-x-3">
            <span
              aria-hidden
              className="grid size-7 place-items-center rounded-full border border-line bg-elevated text-sm font-semibold text-highlight tabular-nums"
            >
              {i + 1}
            </span>
            <div>
              <h3 className="font-medium">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-fg-3">{step.body}</p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
