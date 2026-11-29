import { CircleSlash } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { messages } from "@/config/messages";

/**
 * Frame of the public pages behind Event and Feedback QR codes (/e/…, /f/…): visitors
 * arrive from a scan, usually on a phone, so the content is one narrow column.
 */
export function PublicQrShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <main className="mx-auto grid w-full max-w-2xl gap-8 px-4 py-8 sm:py-12">{children}</main>
      <footer className="mx-auto flex max-w-2xl items-center gap-2 px-4 pb-8 text-xs text-fg-3">
        <LogoMark className="size-5" />
        {messages.publicPage.poweredBy}
      </footer>
    </div>
  );
}

/** Unknown, switched off or not this kind of code. */
export function PublicQrUnavailable({ inactive = false }: { inactive?: boolean }) {
  const t = messages.publicPage;
  return (
    <div className="grid justify-items-center gap-3 py-16 text-center">
      <CircleSlash className="size-10 text-fg-3" aria-hidden />
      <h1 className="text-xl font-semibold">{t.unavailableTitle}</h1>
      <p className="max-w-sm text-fg-3">{inactive ? t.inactive : t.unavailable}</p>
    </div>
  );
}

export function PublicQrSkeleton() {
  return (
    <div className="grid gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">{messages.publicPage.loading}</span>
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-32 rounded-2xl" />
      <Skeleton className="h-24 rounded-2xl" />
    </div>
  );
}
