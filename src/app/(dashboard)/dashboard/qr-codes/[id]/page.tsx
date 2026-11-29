import { ArrowLeft, BarChart3, Copy, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { QrCampaignControl } from "@/features/campaigns/components/qr-campaign-control";
import { getCampaign, listCampaignOptions } from "@/features/campaigns/queries";
import { QrActiveSwitch } from "@/features/qr-codes/components/qr-active-switch";
import { QrCodeForm } from "@/features/qr-codes/components/qr-code-form";
import { qrEditorCardClass } from "@/features/qr-codes/components/qr-editor-spacing";
import { QrStatusBadge } from "@/features/qr-codes/components/qr-status-badge";
import { utmFromRecord } from "@/features/qr-codes/dynamic-url/prefill";
import { eventFormFromContent, parseEventContent } from "@/features/qr-codes/events/schema";
import { FeedbackResponses } from "@/features/qr-codes/feedback/components/feedback-responses";
import { getFeedbackSummary, listFeedbackResponses } from "@/features/qr-codes/feedback/queries";
import { parseFeedbackContent } from "@/features/qr-codes/feedback/schema";
import { getQrCode } from "@/features/qr-codes/queries/qr-code-queries";
import { qrTypeOf } from "@/features/qr-codes/types";
import { publicQrPagePath, qrPayloadUrl } from "@/lib/qr/public-page";
import { formatDateTime } from "@/lib/format";

import { parseQrStyle } from "@/lib/qr/qr-style";

export const metadata: Metadata = { title: messages.qr.details };

/** ?valaszok=N: the page of feedback responses. */
const RESPONSES_PAGE_PARAM = "valaszok";

export default async function QrCodeDetailPage({
  params,
  searchParams,
}: PageProps<"/dashboard/qr-codes/[id]">) {
  const { id } = await params;
  const qr = await getQrCode(id);
  if (!qr) notFound();
  const type = qrTypeOf(qr);
  const event = type === "event" ? parseEventContent(qr.content) : null;
  const feedback = type === "feedback" ? parseFeedbackContent(qr.content) : null;

  // Feedback codes: the summary covers every response; the list shows one page of them.
  let feedbackSection: React.ReactNode = null;
  if (type === "feedback") {
    const requested = Number((await searchParams)[RESPONSES_PAGE_PARAM] ?? 1);
    const summary = await getFeedbackSummary(qr.id);
    const page = await listFeedbackResponses(qr.id, requested, summary.responseCount);
    feedbackSection = (
      <FeedbackResponses
        summary={summary}
        page={page}
        pageHref={(n) => `/dashboard/qr-codes/${qr.id}?${RESPONSES_PAGE_PARAM}=${n}`}
      />
    );
  }
  // RLS: null if the campaign is not the user's (cannot happen: the FK enforces ownership).
  const [campaign, campaignOptions] = await Promise.all([
    qr.campaign_id ? getCampaign(qr.campaign_id) : null,
    listCampaignOptions(),
  ]);

  const qrBaseUrl = getPublicEnv().NEXT_PUBLIC_QR_BASE_URL;
  // What the printed code encodes: /r/… for URL codes, the public page for the others.
  const qrUrl = qrPayloadUrl(type, qr.slug, qrBaseUrl);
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
        description={
          <span className="flex flex-wrap items-center gap-2">
            <QrStatusBadge isActive={qr.is_active} />
            {type !== "url" && <Badge variant="secondary">{messages.qrTypes[type].label}</Badge>}
          </span>
        }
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
        slug={qr.slug}
        qrUrl={qrUrl}
        fileName={`qr-${qr.slug}`}
        type={type}
        inCampaign={qr.campaign_id !== null}
        defaultValues={{
          name: qr.name,
          style: parseQrStyle(qr.style),
          ...(type === "url" && {
            destinationUrl: qr.destination_url ?? "",
            utm: utmFromRecord(qr),
          }),
          ...(event && { event: eventFormFromContent(event) }),
          ...(feedback && { feedback }),
        }}
        previewExtras={
          <Card className={qrEditorCardClass}>
            <CardContent className="grid gap-4">
              <div className="grid gap-1.5">
                <p className="text-sm font-medium">{t.status}</p>
                <p id={`active-${qr.id}-hint`} className="text-xs text-muted-foreground">
                  {t.activeHint}
                </p>
                <QrActiveSwitch qrCodeId={qr.id} isActive={qr.is_active} />
              </div>
              {type !== "url" && (
                <Button asChild variant="outline" size="sm" className="justify-self-start">
                  <a
                    href={publicQrPagePath(type, qr.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink aria-hidden /> {messages.qrTypes[type].target}
                  </a>
                </Button>
              )}
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t pt-4 text-sm">
                <dt className="text-muted-foreground">{t.createdAt}</dt>
                <dd>{formatDateTime(qr.created_at)}</dd>
                <dt className="text-muted-foreground">{t.updatedAt}</dt>
                <dd>{formatDateTime(qr.updated_at)}</dd>
              </dl>
            </CardContent>
          </Card>
        }
        dataExtras={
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
        }
      />
      {feedbackSection && <div className="mt-10">{feedbackSection}</div>}
    </>
  );
}
