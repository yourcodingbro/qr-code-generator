import { Button } from "@yourcodingbro/components";
import { ChevronLeft, ChevronRight, MessageSquareText, Star } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { MetricTile } from "@/components/metric-tile";
import { messages } from "@/config/messages";
import type { FeedbackResponsePage, FeedbackSummary } from "@/features/qr-codes/feedback/queries";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Average with one decimal, Hungarian style ("4,3"). */
function formatAverage(value: number): string {
  return new Intl.NumberFormat("hu-HU", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={messages.feedback.ratingLabel(rating)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={cn("size-4", n <= rating ? "fill-amber-400 text-amber-400" : "text-fg-3")}
        />
      ))}
    </span>
  );
}

/**
 * The owner's view of a Feedback code: the average over all responses (not just this
 * page), the number of responses (independent of scans) and the responses, newest first.
 */
export function FeedbackResponses({
  summary,
  page,
  pageHref,
}: {
  summary: FeedbackSummary;
  page: FeedbackResponsePage;
  /** Link to another page of responses. */
  pageHref: (page: number) => string;
}) {
  const t = messages.feedback;
  const pager = messages.analytics;

  return (
    <section aria-labelledby="feedback-responses-title" className="grid gap-4">
      <div>
        <h2 id="feedback-responses-title" className="font-medium">
          {t.responsesTitle}
        </h2>
        <p className="text-sm text-fg-3">{t.responsesDescription}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <MetricTile
          label={t.average}
          value={
            summary.averageRating === null
              ? t.averageNone
              : t.averageValue(formatAverage(summary.averageRating))
          }
          icon={<Star className="size-4" aria-hidden />}
        />
        <MetricTile
          label={t.responseCount}
          value={formatNumber(summary.responseCount)}
          icon={<MessageSquareText className="size-4" aria-hidden />}
        />
      </div>

      {summary.responseCount === 0 ? (
        <EmptyState
          title={t.emptyTitle}
          description={t.emptyDescription}
          icon={<MessageSquareText className="size-6" aria-hidden />}
        />
      ) : (
        <>
          <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {page.responses.map((r) => (
              <li key={r.id} className="grid gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Stars rating={r.rating} />
                  <time dateTime={r.createdAt} className="text-xs text-fg-3">
                    <span className="sr-only">{t.submittedAt}: </span>
                    {formatDateTime(r.createdAt)}
                  </time>
                </div>
                {r.comment ? (
                  <p className="text-sm break-words whitespace-pre-line">{r.comment}</p>
                ) : (
                  <p className="text-sm text-fg-3 italic">{t.noComment}</p>
                )}
              </li>
            ))}
          </ol>
          {page.pageCount > 1 && (
            <nav className="flex items-center justify-between gap-2" aria-label="Lapozás">
              <p className="text-sm text-muted-foreground">
                {pager.pageOf(page.page, page.pageCount)}
              </p>
              <div className="flex gap-2">
                <PageLink disabled={page.page <= 1} href={pageHref(page.page - 1)}>
                  <ChevronLeft aria-hidden /> {pager.previous}
                </PageLink>
                <PageLink disabled={page.page >= page.pageCount} href={pageHref(page.page + 1)}>
                  {pager.next} <ChevronRight aria-hidden />
                </PageLink>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <Button variant="outline" size="lg" disabled>
        {children}
      </Button>
    );
  }
  return (
    <Button asChild variant="outline" size="lg">
      <Link href={href} scroll={false}>
        {children}
      </Link>
    </Button>
  );
}
