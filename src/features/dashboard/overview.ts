import { qrTypeOf, type QrType } from "@/features/qr-codes/types";

export type DashboardQrRow = {
  id: string;
  name: string;
  /** Null for Event and Feedback codes (they open a page, not a URL). */
  destinationUrl: string | null;
  type: QrType;
  createdAt: string;
  /** qr_codes.is_active: whether the redirect is live (the app's only status flag). */
  isActive: boolean;
  campaignId: string | null;
  /** All-time human scans (is_bot = false), same rule as the analytics totals. */
  scanCount: number;
};

export type DashboardOverview = {
  totalQrCodes: number;
  totalScans: number;
  /** Ranked by scan count, newest first on ties (ordered by the database). */
  qrCodes: DashboardQrRow[];
};

/** Totals are derived from the same rows as the list, so they can never disagree. */
export function summarizeDashboard(qrCodes: DashboardQrRow[]): DashboardOverview {
  return {
    totalQrCodes: qrCodes.length,
    totalScans: qrCodes.reduce((sum, row) => sum + row.scanCount, 0),
    qrCodes,
  };
}

/** An active campaign on the dashboard (counts follow the campaign page: all codes, human scans). */
export type DashboardCampaignRow = {
  id: string;
  name: string;
  createdAt: string;
  qrCount: number;
  scanCount: number;
};

export type DashboardHome = {
  /** False only for a user who has never created a code (codes cannot be deleted). */
  hasAnyQrCodes: boolean;
  activeQrCodes: number;
  /** Campaigns with at least one active code; campaigns have no status of their own. */
  activeCampaigns: number;
  /** All-time human scans of every code, active or not. */
  totalScans: number;
  /** Active codes only (standalone and in campaigns), in the database ranking. */
  qrCodes: DashboardQrRow[];
  /** Active campaigns, most scans first, newest first on ties. */
  campaigns: DashboardCampaignRow[];
};

/**
 * The /dashboard numbers. Codes come ranked from get_dashboard_qr_codes; campaigns from
 * get_campaigns_overview (the campaign page's counts), kept when they have an active code.
 */
export function summarizeDashboardHome(
  rows: DashboardQrRow[],
  campaigns: DashboardCampaignRow[] = [],
): DashboardHome {
  const active = rows.filter((row) => row.isActive);
  const activeCampaignIds = new Set(active.flatMap((row) => row.campaignId ?? []));
  const activeCampaigns = campaigns
    .filter((c) => activeCampaignIds.has(c.id))
    .toSorted(
      (a, b) =>
        b.scanCount - a.scanCount ||
        b.createdAt.localeCompare(a.createdAt) ||
        a.id.localeCompare(b.id),
    );
  return {
    hasAnyQrCodes: rows.length > 0,
    activeQrCodes: active.length,
    activeCampaigns: activeCampaignIds.size,
    totalScans: rows.reduce((sum, row) => sum + row.scanCount, 0),
    qrCodes: active,
    campaigns: activeCampaigns,
  };
}

/** Maps a get_dashboard_qr_codes() row. */
export function toDashboardRow(row: {
  id: string;
  name: string;
  destination_url: string | null;
  type: string;
  created_at: string;
  is_active: boolean;
  campaign_id: string | null;
  scan_count: number;
}): DashboardQrRow {
  return {
    id: row.id,
    name: row.name,
    destinationUrl: row.destination_url,
    type: qrTypeOf(row),
    createdAt: row.created_at,
    isActive: row.is_active,
    campaignId: row.campaign_id,
    scanCount: Number(row.scan_count),
  };
}
