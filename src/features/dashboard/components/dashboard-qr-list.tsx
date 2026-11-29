import { BarChart3, ChevronRight, Copy } from "lucide-react";
import Link from "next/link";

import { RelativeTime } from "@/components/relative-time";
import { messages } from "@/config/messages";
import { RemoveFromCampaignButton } from "@/features/campaigns/components/remove-from-campaign-button";
import type { DashboardQrRow } from "@/features/dashboard/overview";
import { qrTargetLabel } from "@/features/qr-codes/types";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DashboardQrListProps = {
  qrCodes: readonly DashboardQrRow[];
  /** Reference time for relative timestamps (fixed for sample data). */
  now?: Date;
  /** Sample rows (landing page): no links to detail or analytics pages. */
  sample?: boolean;
  /** On a campaign page: adds a "remove from campaign" action per row. */
  campaignId?: string;
};

const actionClass =
  "grid size-8 place-items-center rounded-md text-fg-3 hover:bg-elevated hover:text-foreground";

/**
 * Compact ranked list: name, destination, scan count and relative creation time per row.
 * Narrow (by the list's own width, so it also fits inside frames): two columns
 * (details | count, then time | actions); from 36rem wide: one line per row.
 */
export function DashboardQrList({
  qrCodes,
  now,
  sample = false,
  campaignId,
}: DashboardQrListProps) {
  const t = messages.dashboard;
  // Sample rows have no actions column.
  const columns = sample
    ? "@xl:grid-cols-[minmax(0,1fr)_6rem_8rem]"
    : campaignId
      ? "@xl:grid-cols-[minmax(0,1fr)_7rem_9rem_8.5rem]"
      : "@xl:grid-cols-[minmax(0,1fr)_7rem_9rem_6.5rem]";
  return (
    <div className="@container overflow-hidden rounded-xl border border-line bg-surface">
      {/* Visual column labels only; each row carries its own screen-reader labels. */}
      <div
        aria-hidden
        className={cn(
          "hidden gap-x-4 border-b border-line px-4 py-2 text-xs font-medium text-fg-3 @xl:grid",
          columns,
        )}
      >
        <span>{messages.qr.name}</span>
        <span className="text-right">{t.scans}</span>
        <span className="text-right">{t.created}</span>
      </div>
      <ol className="divide-y divide-line">
        {qrCodes.map((qr) => (
          <li
            key={qr.id}
            className={cn(
              "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3",
              columns,
            )}
          >
            <div className="min-w-0">
              {sample ? (
                <p className="line-clamp-2 font-medium break-words">{qr.name}</p>
              ) : (
                <Link
                  href={`/dashboard/qr-codes/${qr.id}`}
                  className="line-clamp-2 rounded font-medium break-words hover:underline"
                >
                  {qr.name}
                </Link>
              )}
              <p
                className="truncate text-sm text-fg-3"
                title={qrTargetLabel(qr.type, qr.destinationUrl, messages.qrTypes)}
              >
                <span className="sr-only">{t.destination}: </span>
                {qrTargetLabel(qr.type, qr.destinationUrl, messages.qrTypes)}
              </p>
            </div>

            <p className="text-right text-sm @xl:text-base">
              <span className="font-semibold tabular-nums">{formatNumber(qr.scanCount)}</span>{" "}
              <span className="text-fg-3 @xl:sr-only">{t.scans.toLowerCase()}</span>
            </p>

            <p className="text-xs text-fg-3 @xl:text-right @xl:text-sm">
              <span className="sr-only">{t.created}: </span>
              <RelativeTime dateTime={qr.createdAt} now={now} />
            </p>

            {!sample && (
              <div className="flex justify-end gap-1">
                <Link
                  href={`/dashboard/qr-codes/${qr.id}/analytics`}
                  aria-label={`${messages.qr.statistics}: ${qr.name}`}
                  className={actionClass}
                >
                  <BarChart3 className="size-4" aria-hidden />
                </Link>
                <Link
                  href={`/dashboard/qr-codes/new?duplicate=${qr.id}`}
                  aria-label={`${messages.qr.duplicate}: ${qr.name}`}
                  title={messages.qr.duplicate}
                  className={actionClass}
                >
                  <Copy className="size-4" aria-hidden />
                </Link>
                {campaignId && (
                  <RemoveFromCampaignButton
                    campaignId={campaignId}
                    qrCodeId={qr.id}
                    qrName={qr.name}
                  />
                )}
                <Link
                  href={`/dashboard/qr-codes/${qr.id}`}
                  aria-label={`${messages.qr.details}: ${qr.name}`}
                  className={actionClass}
                >
                  <ChevronRight className="size-4" aria-hidden />
                </Link>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
