import "server-only";

import { getCampaign, getCampaignOverview } from "@/features/campaigns/queries";
import type { UtmParams } from "@/features/qr-codes/dynamic-url/lib/utm";
import { createSupabaseServerClient } from "@/supabase/server";

import { buildReportRows, type CampaignReport } from "./report-model";

/**
 * Report data for one campaign, or null when the campaign does not exist or
 * belongs to someone else (RLS). Uses the campaign page's ranked query, so the
 * totals and the order always match the page.
 */
export async function getCampaignReport(
  campaignId: string,
  now: Date,
): Promise<CampaignReport | null> {
  const campaign = await getCampaign(campaignId);
  if (!campaign) return null;

  const supabase = await createSupabaseServerClient();
  const [overview, utm] = await Promise.all([
    getCampaignOverview(campaign.id),
    supabase
      .from("qr_codes")
      .select("id, utm_source, utm_medium, utm_campaign, utm_content, utm_term")
      .eq("campaign_id", campaign.id),
  ]);
  if (utm.error) throw new Error(`Failed to load UTM settings (${utm.error.code})`);

  const utmById = new Map<string, UtmParams>(utm.data.map(({ id, ...params }) => [id, params]));
  return {
    campaignName: campaign.name,
    generatedAt: now,
    totalQrCodes: overview.totalQrCodes,
    totalScans: overview.totalScans,
    rows: buildReportRows(overview.qrCodes, utmById),
  };
}
