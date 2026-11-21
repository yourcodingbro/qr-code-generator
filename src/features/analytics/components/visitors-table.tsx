import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { messages } from "@/config/messages";
import type { VisitorRow } from "@/features/analytics/types";
import { formatCountry, formatDateTime, formatNumber } from "@/lib/format";

import { analyticsHref, type AnalyticsState } from "./analytics-href";

export function deviceLabel(value: string | null): string {
  if (!value) return messages.analytics.unknown;
  return messages.deviceTypes[value] ?? value;
}

export function VisitorsTable({
  qrCodeId,
  rows,
  total,
  pageSize,
  state,
}: {
  qrCodeId: string;
  rows: VisitorRow[];
  total: number;
  pageSize: number;
  state: AnalyticsState;
}) {
  const t = messages.analytics;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (total === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{t.noVisitors}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">{t.visitor}</TableHead>
              <TableHead className="text-right">{t.openings}</TableHead>
              <TableHead>{t.firstOpening}</TableHead>
              <TableHead>{t.lastOpening}</TableHead>
              <TableHead>{t.device}</TableHead>
              <TableHead>{t.os}</TableHead>
              <TableHead className="pr-4">{t.country}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.visitorKey}>
                <TableCell className="pl-4">
                  <Link
                    href={analyticsHref(qrCodeId, { ...state, visitor: row.visitorKey })}
                    scroll={false}
                    className="rounded font-mono text-sm font-medium text-[oklch(0.8_0.12_255)] hover:underline"
                  >
                    {t.visitorLabel(row.visitorKey)}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatNumber(row.openingCount)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatDateTime(row.firstOpenedAt)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(row.lastOpenedAt)}
                </TableCell>
                <TableCell>{deviceLabel(row.deviceType)}</TableCell>
                <TableCell>{row.operatingSystem ?? t.unknown}</TableCell>
                <TableCell className="pr-4">
                  {formatCountry(row.countryCode) ?? t.unknown}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <nav className="flex items-center justify-between gap-2" aria-label="Lapozás">
          <p className="text-sm text-muted-foreground">{t.pageOf(state.page, totalPages)}</p>
          <div className="flex gap-2">
            <PageLink
              disabled={state.page <= 1}
              href={analyticsHref(qrCodeId, { ...state, page: state.page - 1, visitor: null })}
            >
              <ChevronLeft aria-hidden /> {t.previous}
            </PageLink>
            <PageLink
              disabled={state.page >= totalPages}
              href={analyticsHref(qrCodeId, { ...state, page: state.page + 1, visitor: null })}
            >
              {t.next} <ChevronRight aria-hidden />
            </PageLink>
          </div>
        </nav>
      )}
    </div>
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
