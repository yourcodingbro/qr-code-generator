import { ArrowLeft, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { messages } from "@/config/messages";
import {
  analyticsHref,
  type AnalyticsState,
} from "@/features/qr-codes/components/analytics/analytics-href";
import { SegmentedLinks } from "@/features/qr-codes/components/analytics/segmented-links";
import { SummaryCards } from "@/features/qr-codes/components/analytics/summary-cards";
import { VisitorHistory } from "@/features/qr-codes/components/analytics/visitor-history";
import { VisitorHistoryDialog } from "@/features/qr-codes/components/analytics/visitor-history-dialog";
import { VisitorsChart } from "@/features/qr-codes/components/analytics/visitors-chart";
import { VisitorsTable } from "@/features/qr-codes/components/analytics/visitors-table";
import { QrStatusBadge } from "@/features/qr-codes/components/qr-status-badge";
import {
  getQrDailySeries,
  getQrSummary,
  getQrVisitorHistory,
  getQrVisitors,
  VISITORS_PAGE_SIZE,
} from "@/features/qr-codes/queries/analytics-queries";
import { getQrCode } from "@/features/qr-codes/queries/qr-code-queries";
import {
  analyticsMetricSchema,
  analyticsRangeSchema,
  pageSchema,
  visitorKeySchema,
} from "@/features/qr-codes/schemas/qr-code-schema";
import { hasAnyValue, toChartData } from "@/lib/analytics/chart-series";

export const metadata: Metadata = { title: messages.analytics.title };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function QrAnalyticsPage({
  params,
  searchParams,
}: PageProps<"/dashboard/qr-codes/[id]/analytics">) {
  const { id } = await params;
  const sp = await searchParams;

  // Invalid range/metric/page values fall back to safe defaults.
  const state: AnalyticsState = {
    range: analyticsRangeSchema.parse(first(sp.range)),
    metric: analyticsMetricSchema.parse(first(sp.metric)),
    page: pageSchema.parse(first(sp.page)),
  };
  const visitorParam = visitorKeySchema.safeParse(first(sp.visitor));
  const visitorKey = visitorParam.success ? visitorParam.data : null;

  const qr = await getQrCode(id);
  if (!qr) notFound();

  const [summary, series, visitors, history] = await Promise.all([
    getQrSummary(qr.id),
    getQrDailySeries(qr.id, state.range, state.metric),
    getQrVisitors(qr.id, state.page),
    visitorKey ? getQrVisitorHistory(qr.id, visitorKey) : Promise.resolve(null),
  ]);

  const t = messages.analytics;
  const chartData = toChartData(series);
  const metricLabel = state.metric === "new" ? t.newVisitors : t.dailyUnique;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link href={`/dashboard/qr-codes/${qr.id}`}>
          <ArrowLeft aria-hidden /> {qr.name}
        </Link>
      </Button>
      <PageHeader
        title={`${t.title}: ${qr.name}`}
        description={<QrStatusBadge isActive={qr.is_active} />}
      />

      <div className="space-y-6">
        <SummaryCards summary={summary} />

        <Card>
          <CardHeader className="gap-4 sm:flex sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>{metricLabel}</CardTitle>
              <CardDescription>
                {state.range === "7" ? t.days7 : t.days30} · Europe/Budapest
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <SegmentedLinks
                label="Mutató"
                options={[
                  {
                    label: t.dailyUnique,
                    href: analyticsHref(qr.id, { ...state, metric: "daily_unique" }),
                    active: state.metric === "daily_unique",
                  },
                  {
                    label: t.newVisitors,
                    href: analyticsHref(qr.id, { ...state, metric: "new" }),
                    active: state.metric === "new",
                  },
                ]}
              />
              <SegmentedLinks
                label="Időszak"
                options={[
                  {
                    label: t.days7,
                    href: analyticsHref(qr.id, { ...state, range: "7" }),
                    active: state.range === "7",
                  },
                  {
                    label: t.days30,
                    href: analyticsHref(qr.id, { ...state, range: "30" }),
                    active: state.range === "30",
                  },
                ]}
              />
            </div>
          </CardHeader>
          <CardContent>
            {hasAnyValue(chartData) ? (
              <VisitorsChart data={chartData} label={metricLabel} />
            ) : (
              <div className="grid h-64 place-items-center rounded-lg border border-dashed text-sm text-muted-foreground">
                {t.chartEmpty}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.visitorsTitle}</CardTitle>
            <CardDescription>{t.visitorsDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <VisitorsTable
              qrCodeId={qr.id}
              rows={visitors.rows}
              total={visitors.total}
              pageSize={VISITORS_PAGE_SIZE}
              state={state}
            />
          </CardContent>
        </Card>

        <Alert>
          <Info aria-hidden />
          <AlertDescription>{t.disclaimer}</AlertDescription>
        </Alert>
      </div>

      {visitorKey && history && (
        <VisitorHistoryDialog
          key={visitorKey}
          title={t.visitorLabel(visitorKey)}
          description={t.historyDescription}
          closeHref={analyticsHref(qr.id, state)}
        >
          <VisitorHistory events={history} />
        </VisitorHistoryDialog>
      )}
    </>
  );
}
