import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { RelativeTime } from "@/components/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { messages } from "@/config/messages";
import type { CampaignListItem } from "@/features/campaigns/types";
import { formatNumber } from "@/lib/format";

/** Compact campaign rows: name, code count, scan total and relative creation time. */
export function CampaignList({ campaigns, now }: { campaigns: CampaignListItem[]; now: Date }) {
  const t = messages.campaigns;
  return (
    <div className="@container overflow-hidden rounded-xl border border-line bg-surface">
      <div
        aria-hidden
        className="hidden grid-cols-[minmax(0,1fr)_6rem_8rem_9rem_2rem] gap-x-4 border-b border-line px-4 py-2 text-xs font-medium text-fg-3 @xl:grid"
      >
        <span>{t.name}</span>
        <span className="text-right">{t.qrCount}</span>
        <span className="text-right">{t.scans}</span>
        <span className="text-right">{t.createdAt}</span>
      </div>
      <ul className="divide-y divide-line">
        {campaigns.map((c) => (
          <li key={c.id}>
            <Link
              href={`/dashboard/campaigns/${c.id}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-elevated/60 @xl:grid-cols-[minmax(0,1fr)_6rem_8rem_9rem_2rem]"
            >
              <span className="line-clamp-2 font-medium break-words">{c.name}</span>
              <span className="text-right text-sm text-fg-3 @xl:text-base @xl:text-foreground">
                <span className="tabular-nums">{formatNumber(c.qrCount)}</span>
                <span className="@xl:sr-only"> {t.qrUnit}</span>
              </span>
              <span className="text-sm @xl:text-right @xl:text-base">
                <span className="font-semibold tabular-nums">{formatNumber(c.scanCount)}</span>
                <span className="text-fg-3 @xl:sr-only">
                  {" "}
                  {messages.dashboard.scans.toLowerCase()}
                </span>
              </span>
              <span className="text-right text-xs text-fg-3 @xl:text-sm">
                <span className="sr-only">{t.createdAt}: </span>
                <RelativeTime dateTime={c.createdAt} now={now} />
              </span>
              <ChevronRight className="hidden size-4 text-fg-3 @xl:block" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Suspense fallback shaped like CampaignList. */
export function CampaignListSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-xl border border-line bg-surface"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">{messages.campaigns.loading}</span>
      <ul className="divide-y divide-line">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} className="flex items-center justify-between gap-4 px-4 py-4">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-24" />
          </li>
        ))}
      </ul>
    </div>
  );
}
