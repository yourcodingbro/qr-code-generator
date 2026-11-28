import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  /** Primary call to action, e.g. a Button that links to the create flow. */
  action?: React.ReactNode;
  className?: string;
};

/** Placeholder for a list or page that has no content yet, with one clear next step. */
export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-12 text-center",
        className,
      )}
    >
      {icon && (
        <span className="grid size-12 place-items-center rounded-xl bg-brand/15 text-highlight">
          {icon}
        </span>
      )}
      <h2 className={cn("font-medium", icon && "mt-4")}>{title}</h2>
      {description && <p className="mt-1 max-w-sm text-sm text-fg-3">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
