import { ArrowLeft, BarChart3, Copy, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { CopyButton } from "@/components/copy-button";
import { QrCampaignControl } from "@/features/campaigns/components/qr-campaign-control";
import { getCampaign, listCampaignOptions } from "@/features/campaigns/queries";
import { QrActiveSwitch } from "@/features/qr-codes/components/qr-active-switch";
import { QrCodeForm } from "@/features/qr-codes/components/qr-code-form";
import { qrEditorCardClass } from "@/features/qr-codes/components/qr-editor-spacing";
import { QrStatusBadge } from "@/features/qr-codes/components/qr-status-badge";
import { utmFromRecord } from "@/features/qr-codes/prefill";
import { getQrCode } from "@/features/qr-codes/queries/qr-code-queries";
import { formatDateTime } from "@/lib/format";
import { buildRedirectUrl } from "@/lib/qr/create-slug";
import { parseQrStyle } from "@/lib/qr/qr-style";

export const metadata: Metadata = { title: messages.qr.details };

export default async function QrCodeDetailPage({ params }: PageProps<"/dashboard/qr-codes/[id]">) {
  const { id } = await params;
  const qr = await getQrCode(id);
  if (!qr) notFound();
  // RLS: null if the campaign is not the user's (cannot happen: the FK enforces ownership).
  const [campaign, campaignOptions] = await Promise.all([
    qr.campaign_id ? getCampaign(qr.campaign_id) : null,
    listCampaignOptions(),
  ]);

  const qrBaseUrl = getPublicEnv().NEXT_PUBLIC_QR_BASE_URL;
  const redirectUrl = buildRedirectUrl(qr.slug, qrBaseUrl);
  const t = messages.qr;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link href="/dashboard/qr-codes">
          <ArrowLeft aria-hidden /> {t.back}
        </Link>
      </Button>
      <PageHeader
        title={qr.name}
        description={<QrStatusBadge isActive={qr.is_active} />}
        actions={
          <>
            <Button asChild size="lg" variant="outline">
              <Link href={`/dashboard/qr-codes/new?duplicate=${qr.id}`}>
                <Copy aria-hidden /> {t.duplicate}
              </Link>
            </Button>
            <Button asChild size="lg">
              <Link href={`/dashboard/qr-codes/${qr.id}/analytics`}>
                <BarChart3 aria-hidden /> {t.statistics}
              </Link>
            </Button>
          </>
        }
      />

      <QrCodeForm
        qrCodeId={qr.id}
        qrBaseUrl={qrBaseUrl}
        redirectUrl={redirectUrl}
        fileName={`qr-${qr.slug}`}
        inCampaign={qr.campaign_id !== null}
        defaultValues={{
          name: qr.name,
          destinationUrl: qr.destination_url,
          utm: utmFromRecord(qr),
          style: parseQrStyle(qr.style),
        }}
        dataAside={
          <>
            <Card className={qrEditorCardClass}>
              <CardHeader>
                <CardTitle>{t.redirectUrl}</CardTitle>
                <CardDescription>{t.redirectHint}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <code
                  className="block rounded-lg border bg-background/60 px-3 py-2 font-mono text-sm break-all"
                  data-testid="redirect-url"
                >
                  {redirectUrl}
                </code>
                <div className="flex flex-wrap gap-3">
                  <CopyButton value={redirectUrl} label={t.copy} copiedMessage={t.copied} />
                  <Button asChild variant="ghost" size="lg">
                    <a href={redirectUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink aria-hidden /> {t.open}
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
            <Card className={qrEditorCardClass}>
              <CardHeader>
                <CardTitle>{t.status}</CardTitle>
                <CardDescription id={`active-${qr.id}-hint`}>{t.activeHint}</CardDescription>
              </CardHeader>
              <CardContent>
                <QrActiveSwitch qrCodeId={qr.id} isActive={qr.is_active} />
              </CardContent>
            </Card>
            <Card className={qrEditorCardClass}>
              <CardHeader>
                <CardTitle>{t.campaign}</CardTitle>
              </CardHeader>
              <CardContent>
                <QrCampaignControl
                  qrCodeId={qr.id}
                  campaign={campaign && { id: campaign.id, name: campaign.name }}
                  campaigns={campaignOptions}
                />
              </CardContent>
            </Card>
            <Card className={qrEditorCardClass}>
              <CardContent>
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
                  <dt className="text-muted-foreground">{t.createdAt}</dt>
                  <dd>{formatDateTime(qr.created_at)}</dd>
                  <dt className="text-muted-foreground">{t.updatedAt}</dt>
                  <dd>{formatDateTime(qr.updated_at)}</dd>
                </dl>
              </CardContent>
            </Card>
          </>
        }
      />
    </>
  );
}
