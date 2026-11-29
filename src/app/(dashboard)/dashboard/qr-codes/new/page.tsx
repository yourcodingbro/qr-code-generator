import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { getCampaign, listCampaignOptions } from "@/features/campaigns/queries";
import { QrCodeCreateForm } from "@/features/qr-codes/components/qr-code-create-form";
import { QrTypePicker } from "@/features/qr-codes/components/qr-type-picker";
import {
  campaignPrefill,
  duplicatePrefill,
  type QrCreatePrefill,
} from "@/features/qr-codes/prefill";
import { getQrCode } from "@/features/qr-codes/queries/qr-code-queries";
import { isQrType, type QrType } from "@/features/qr-codes/types";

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
  const typeParam = first(sp.type);
  const qrBaseUrl = getPublicEnv().NEXT_PUBLIC_QR_BASE_URL;

  // Prefill only from the user's own records (RLS); unknown ids fall back to an empty form.
  const [campaigns, original, campaign] = await Promise.all([
    listCampaignOptions(),
    duplicateId ? getQrCode(duplicateId) : null,
    !duplicateId && campaignId ? getCampaign(campaignId) : null,
  ]);
  // A duplicate keeps the original's type; otherwise the type is chosen first.
  const type: QrType | null = original
    ? duplicatePrefill(original).type
    : isQrType(typeParam)
      ? typeParam
      : null;
  const cancelHref = original
    ? `/dashboard/qr-codes/${original.id}`
    : campaign
      ? `/dashboard/campaigns/${campaign.id}`
      : "/dashboard/qr-codes";
  const title = original ? `${messages.qr.duplicate}: ${original.name}` : messages.nav.newQrCode;

  if (!type) {
    return (
      <>
        <PageHeader title={title} description={messages.qrTypes.description} />
        <QrTypePicker
          hrefFor={(t) => {
            const params = new URLSearchParams({ type: t });
            if (campaign) params.set("campaign", campaign.id);
            return `/dashboard/qr-codes/new?${params}`;
          }}
        />
      </>
    );
  }

  const prefill: QrCreatePrefill | undefined = original
    ? duplicatePrefill(original)
    : campaign
      ? campaignPrefill(campaign, type)
      : undefined;

  return (
    <>
      <PageHeader
        title={original ? title : `${title}: ${messages.qrTypes[type].label}`}
        description={`A QR-kód a permanens ${qrBaseUrl.replace(/^https?:\/\//, "")}/r/… címet kapja. A létrehozás után letöltheted PNG vagy SVG formátumban.`}
      />
      <QrCodeCreateForm
        // A different prefill source or type remounts the form with fresh defaults and slug.
        key={`${type}-${original?.id ?? campaign?.id ?? "new"}`}
        qrBaseUrl={qrBaseUrl}
        type={type}
        campaigns={campaigns}
        prefill={prefill}
        cancelHref={cancelHref}
      />
    </>
  );
}
