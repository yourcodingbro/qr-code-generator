import Link from "next/link";

import { messages } from "@/config/messages";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-[oklch(0.5_0.18_280)] shadow-[0_0_0_1px_oklch(1_0_0/0.12)_inset]",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-4.5 text-primary-foreground" fill="currentColor">
        <path d="M3 3h7v7H3V3Zm2 2v3h3V5H5Zm9-2h7v7h-7V3Zm2 2v3h3V5h-3ZM3 14h7v7H3v-7Zm2 2v3h3v-3H5Zm9-2h3v3h-3v-3Zm3 3h4v4h-3v-1h-1v-3Zm-3 1h2v3h-2v-3Zm5-4h2v2h-2v-2Z" />
      </svg>
    </span>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2.5 rounded-md font-semibold tracking-tight", className)}
    >
      <LogoMark />
      <span className="flex items-baseline gap-1.5">
        <span>{messages.brand.name}</span>
        <span className="rounded bg-primary/15 px-1.5 py-0.5 text-xs font-medium text-[oklch(0.8_0.12_258)]">
          {messages.brand.product}
        </span>
      </span>
    </Link>
  );
}
