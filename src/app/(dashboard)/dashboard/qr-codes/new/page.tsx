import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { getCampaign, listCampaignOptions } from "@/features/campaigns/queries";
import { QrCodeCreateForm } from "@/features/qr-codes/components/qr-code-create-form";
import {
  campaignPrefill,
  duplicatePrefill,
  type QrCreatePrefill,
} from "@/features/qr-codes/prefill";
import { getQrCode } from "@/features/qr-codes/queries/qr-code-queries";

export const metadata: Metadata = { title: messages.nav.newQrCode };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewQrCodePage({
  searchParams,
}: PageProps<"/dashboard/qr-codes/new">) {
  const sp = await searchParams;
  const duplicateId = first(sp.duplicate);
  const campaignId = first(sp.campaign);
  const qrBaseUrl = getPublicEnv().NEXT_PUBLIC_QR_BASE_URL;

  // Prefill only from the user's own records (RLS); unknown ids fall back to an empty form.
  const [campaigns, original, campaign] = await Promise.all([
    listCampaignOptions(),
    duplicateId ? getQrCode(duplicateId) : null,
    !duplicateId && campaignId ? getCampaign(campaignId) : null,
  ]);
  const prefill: QrCreatePrefill | undefined = original
    ? duplicatePrefill(original)
    : campaign
      ? campaignPrefill(campaign)
      : undefined;
  const cancelHref = original
    ? `/dashboard/qr-codes/${original.id}`
    : campaign
      ? `/dashboard/campaigns/${campaign.id}`
      : "/dashboard/qr-codes";

  return (
    <>
      <PageHeader
        title={original ? `${messages.qr.duplicate}: ${original.name}` : messages.nav.newQrCode}
        description={`A QR-kód a permanens ${qrBaseUrl.replace(/^https?:\/\//, "")}/r/… címet kapja. A létrehozás után letöltheted PNG vagy SVG formátumban.`}
      />
      <QrCodeCreateForm
        // A different prefill source remounts the form with fresh defaults and a fresh slug.
        key={original?.id ?? campaign?.id ?? "new"}
        qrBaseUrl={qrBaseUrl}
        campaigns={campaigns}
        prefill={prefill}
        cancelHref={cancelHref}
      />
    </>
  );
}
