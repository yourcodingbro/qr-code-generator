import "server-only";

import { requireUser } from "@/features/auth/queries";
import {
  summarizeDashboardHome,
  toDashboardRow,
  type DashboardHome,
} from "@/features/dashboard/overview";
import { createSupabaseServerClient } from "@/supabase/server";

/**
 * The signed-in user's codes and campaigns with all-time scan counts (ranked codes:
 * get_dashboard_qr_codes; campaign totals: get_campaigns_overview). Runs as the user,
 * so RLS limits both to the user's own rows.
 */
export async function getDashboardOverview(): Promise<DashboardHome> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  // shortcut: one request returns at most PostgREST's max-rows (1000) codes; paginate if users exceed that.
  const [codes, campaigns] = await Promise.all([
    supabase.rpc("get_dashboard_qr_codes"),
    supabase.rpc("get_campaigns_overview"),
  ]);
  if (codes.error) throw new Error(`Failed to load dashboard (${codes.error.code})`);
  if (campaigns.error) throw new Error(`Failed to load campaigns (${campaigns.error.code})`);
  return summarizeDashboardHome(
    codes.data.map(toDashboardRow),
    campaigns.data.map((c) => ({
      id: c.id,
      name: c.name,
      createdAt: c.created_at,
      qrCount: Number(c.qr_count),
      scanCount: Number(c.scan_count),
    })),
  );
}
