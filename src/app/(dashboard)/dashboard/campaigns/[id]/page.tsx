import { Button, Card, CardContent, CardHeader, CardTitle } from "@yourcodingbro/components";
import { ArrowLeft, MousePointerClick, Plus, QrCode } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { MetricTile } from "@/components/metric-tile";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { AssignQrForm } from "@/features/campaigns/components/assign-qr-form";
import { CampaignForm } from "@/features/campaigns/components/campaign-form";
import { ExportPdfButton } from "@/features/campaigns/components/export-pdf-button";
import {
  getCampaign,
  getCampaignOverview,
  listAssignableQrCodes,
} from "@/features/campaigns/queries";
import { DashboardQrList } from "@/features/dashboard/components/dashboard-qr-list";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: messages.campaigns.title };

export default async function CampaignDetailPage({
  params,
}: PageProps<"/dashboard/campaigns/[id]">) {
  const { id } = await params;
  const campaign = await getCampaign(id);
  if (!campaign) notFound();

  const [overview, assignable] = await Promise.all([
    getCampaignOverview(campaign.id),
    listAssignableQrCodes(),
  ]);
  const t = messages.campaigns;
  const newQrHref = `/dashboard/qr-codes/new?campaign=${campaign.id}`;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link href="/dashboard/campaigns">
          <ArrowLeft aria-hidden /> {t.title}
        </Link>
      </Button>
      <PageHeader
        title={campaign.name}
        description={campaign.default_destination_url ?? undefined}
        actions={
          <>
            <ExportPdfButton campaignId={campaign.id} />
            <Button asChild size="lg">
              <Link href={newQrHref}>
                <Plus aria-hidden /> {t.newQrInCampaign}
              </Link>
            </Button>
          </>
        }
      />

      <section aria-label={t.title} className="mb-8 grid grid-cols-2 gap-3 sm:gap-4">
        <MetricTile
          label={t.qrCount}
          value={formatNumber(overview.totalQrCodes)}
          icon={<QrCode className="size-4" aria-hidden />}
        />
        <MetricTile
          label={t.scans}
          value={formatNumber(overview.totalScans)}
          hint={messages.dashboard.totalScansHint}
          icon={<MousePointerClick className="size-4" aria-hidden />}
        />
      </section>

      {overview.qrCodes.length === 0 ? (
        <EmptyState
          title={t.emptyCodesTitle}
          description={t.emptyCodesDescription}
          icon={<QrCode className="size-6" aria-hidden />}
          action={
            <Button asChild size="lg">
              <Link href={newQrHref}>
                <Plus aria-hidden /> {t.newQrInCampaign}
              </Link>
            </Button>
          }
        />
      ) : (
        <section aria-labelledby="campaign-list-title">
          <h2 id="campaign-list-title" className="mb-3 font-medium">
            {t.listTitle}
          </h2>
          <DashboardQrList qrCodes={overview.qrCodes} now={new Date()} campaignId={campaign.id} />
        </section>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t.assignTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <AssignQrForm campaignId={campaign.id} qrCodes={assignable} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t.editTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <CampaignForm
              mode="edit"
              campaignId={campaign.id}
              qrBaseUrl={getPublicEnv().NEXT_PUBLIC_QR_BASE_URL}
              defaultValues={{
                name: campaign.name,
                defaultDestinationUrl: campaign.default_destination_url ?? "",
              }}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
