"use client";

import { Lock } from "lucide-react";

import { messages } from "@/config/messages";
import { EventPagePreview } from "@/features/qr-codes/events/components/event-page-preview";
import { FeedbackPagePreview } from "@/features/qr-codes/feedback/components/feedback-page-preview";
import type { QrPageType } from "@/lib/qr/public-page";

/**
 * First item of an Event/Feedback editor's preview column: the public page template in
 * preview mode inside a small browser frame showing the page URL the QR code encodes.
 * Rendered in-app from the form state: it never requests the public URL (no scan is
 * recorded) and never submits feedback.
 */
export function QrPagePreview({
  type,
  slug,
  pageUrl,
  qrBaseUrl,
}: {
  type: QrPageType;
  slug: string;
  /** The absolute public URL (also what the QR code encodes). */
  pageUrl: string;
  qrBaseUrl: string;
}) {
  const t = messages.qr;
  return (
    <section aria-label={t.pagePreview} className="grid gap-2">
      <div className="overflow-hidden rounded-xl border border-line bg-background shadow-sm">
        <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2">
          <span className="flex gap-1" aria-hidden>
            <span className="size-2 rounded-full bg-fg-3/40" />
            <span className="size-2 rounded-full bg-fg-3/40" />
            <span className="size-2 rounded-full bg-fg-3/40" />
          </span>
          <p
            className="flex min-w-0 flex-1 items-center gap-1 truncate rounded-md bg-background px-2 py-0.5 font-mono text-[11px] text-fg-3"
            title={pageUrl}
            data-testid="page-preview-url"
          >
            <Lock className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{pageUrl.replace(/^https?:\/\//, "")}</span>
          </p>
        </div>
        <div className="max-h-[26rem] overflow-y-auto p-4" data-testid="page-preview">
          {type === "event" ? (
            <EventPagePreview slug={slug} qrBaseUrl={qrBaseUrl} />
          ) : (
            <FeedbackPagePreview slug={slug} />
          )}
        </div>
      </div>
      <p className="text-xs text-fg-3">{t.pagePreviewHint}</p>
    </section>
  );
}
