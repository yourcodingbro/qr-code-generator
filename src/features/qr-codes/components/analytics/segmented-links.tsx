import Link from "next/link";

import { cn } from "@/lib/utils";

/** URL-driven toggle group: each option is a link, so state survives reloads. */
export function SegmentedLinks({
  label,
  options,
}: {
  label: string;
  options: { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="inline-flex rounded-lg border bg-background/50 p-0.5">
        {options.map((o) => (
          <li key={o.href}>
            <Link
              href={o.href}
              scroll={false}
              aria-current={o.active ? "true" : undefined}
              className={cn(
                "block rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                o.active && "bg-primary text-primary-foreground hover:text-primary-foreground",
              )}
            >
              {o.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
