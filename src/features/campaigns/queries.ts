import "server-only";

import { requireUser } from "@/features/auth/queries";
import { campaignIdSchema } from "@/features/campaigns/schemas";
import type { AssignableQrCode, Campaign, CampaignListItem } from "@/features/campaigns/types";
import {
  summarizeDashboard,
  toDashboardRow,
  type DashboardOverview,
} from "@/features/dashboard/overview";
import { createSupabaseServerClient } from "@/supabase/server";

// All reads run as the signed-in user: RLS returns only their own campaigns and codes.

export async function listCampaigns(): Promise<CampaignListItem[]> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_campaigns_overview");
  if (error) throw new Error(`Failed to load campaigns (${error.code})`);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    qrCount: Number(row.qr_count),
    scanCount: Number(row.scan_count),
  }));
}

/** Minimal list for pickers (QR create form). */
export async function listCampaignOptions(): Promise<{ id: string; name: string }[]> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("campaigns")
    .select("id, name")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to load campaigns (${error.code})`);
  return data;
}

/** Null for unknown ids and for other users' campaigns (RLS). */
export async function getCampaign(id: string): Promise<Campaign | null> {
  await requireUser();
  if (!campaignIdSchema.safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("campaigns").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to load campaign (${error.code})`);
  return data;
}

/** The campaign's codes ranked like the dashboard (all-time scans, newest first on ties). */
export async function getCampaignOverview(campaignId: string): Promise<DashboardOverview> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_dashboard_qr_codes", {
    p_campaign_id: campaignId,
  });
  if (error) throw new Error(`Failed to load campaign codes (${error.code})`);
  return summarizeDashboard(data.map(toDashboardRow));
}

/** The user's standalone codes: only those can be added to a campaign. */
export async function listAssignableQrCodes(): Promise<AssignableQrCode[]> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("qr_codes")
    .select("id, name")
    .is("campaign_id", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to load QR codes (${error.code})`);
  return data;
}
