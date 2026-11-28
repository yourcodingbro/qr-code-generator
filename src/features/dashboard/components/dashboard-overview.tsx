import { Button } from "@yourcodingbro/components";
import { ListChecks, Megaphone, MousePointerClick, Plus, QrCode, ToggleLeft } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { MetricTile } from "@/components/metric-tile";
import { Skeleton } from "@/components/ui/skeleton";
import { messages } from "@/config/messages";
import { CampaignList } from "@/features/campaigns/components/campaign-list";
import type { DashboardHome } from "@/features/dashboard/overview";
import { formatNumber } from "@/lib/format";

import { DashboardQrList } from "./dashboard-qr-list";

export type DashboardOverviewViewProps = {
  overview: DashboardHome;
  /** Reference time for the relative creation times. */
  now: Date;
};

const METRICS_GRID = "mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4";

/**
 * The /dashboard body below the page header: active codes, active campaigns and
 * all-time scans, then the ranked list of active codes or the matching empty state.
 */
export function DashboardOverviewView({ overview, now }: DashboardOverviewViewProps) {
  const t = messages.dashboard;

  return (
    <>
      <section aria-label={t.title} className={METRICS_GRID}>
        <MetricTile
          label={t.activeCodes}
          value={formatNumber(overview.activeQrCodes)}
          icon={<QrCode className="size-4" aria-hidden />}
        />
        <MetricTile
          label={t.activeCampaigns}
          value={formatNumber(overview.activeCampaigns)}
          hint={t.activeCampaignsHint}
          icon={<Megaphone className="size-4" aria-hidden />}
        />
        <MetricTile
          className="col-span-2 sm:col-span-1"
          label={t.totalScans}
          value={formatNumber(overview.totalScans)}
          hint={t.totalScansHint}
          icon={<MousePointerClick className="size-4" aria-hidden />}
        />
      </section>

      {!overview.hasAnyQrCodes ? (
        <EmptyState
          title={t.emptyTitle}
          description={t.emptyDescription}
          icon={<QrCode className="size-6" aria-hidden />}
          action={
            <Button asChild size="lg">
              <Link href="/dashboard/qr-codes/new">
                <Plus aria-hidden /> {t.firstQrCta}
              </Link>
            </Button>
          }
        />
      ) : overview.qrCodes.length === 0 ? (
        <EmptyState
          title={t.allInactiveTitle}
          description={t.allInactiveDescription}
          icon={<ToggleLeft className="size-6" aria-hidden />}
          action={
            <Button asChild size="lg" variant="outline">
              <Link href="/dashboard/qr-codes">
                <ListChecks aria-hidden /> {t.allInactiveCta}
              </Link>
            </Button>
          }
        />
      ) : (
        <section aria-labelledby="dashboard-list-title">
          <div className="mb-3">
            <h2 id="dashboard-list-title" className="font-medium">
              {t.listTitle}
            </h2>
            <p className="text-sm text-fg-3">{t.listDescription}</p>
          </div>
          <DashboardQrList qrCodes={overview.qrCodes} now={now} />
        </section>
      )}

      <section aria-labelledby="dashboard-campaigns-title" className="mt-10">
        <div className="mb-3">
          <h2 id="dashboard-campaigns-title" className="font-medium">
            {t.campaignsTitle}
          </h2>
          <p className="text-sm text-fg-3">{t.campaignsDescription}</p>
        </div>
        {overview.campaigns.length === 0 ? (
          <EmptyState
            title={t.campaignsEmptyTitle}
            description={t.campaignsEmptyDescription}
            icon={<Megaphone className="size-6" aria-hidden />}
            action={
              <Button asChild size="lg" variant="outline">
                <Link href="/dashboard/campaigns">{t.campaignsEmptyCta}</Link>
              </Button>
            }
          />
        ) : (
          <CampaignList campaigns={overview.campaigns} now={now} />
        )}
      </section>
    </>
  );
}

/** Suspense fallback with the same layout as DashboardOverviewView. */
export function DashboardOverviewSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">{messages.dashboard.loading}</span>
      <div className={METRICS_GRID}>
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="col-span-2 h-28 rounded-xl sm:col-span-1" />
      </div>
      <Skeleton className="mb-3 h-10 w-64" />
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}
