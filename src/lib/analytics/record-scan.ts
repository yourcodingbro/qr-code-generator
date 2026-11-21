import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

export type ScanMetadata = {
  countryCode: string | null;
  region: string | null;
  city: string | null;
  browser: string | null;
  operatingSystem: string | null;
  deviceType: string | null;
};

export type ScanRecord =
  | {
      kind: "human";
      qrCodeId: string;
      scannedAt: Date;
      visitorHash: string;
      metadata: ScanMetadata;
    }
  | { kind: "bot"; qrCodeId: string; scannedAt: Date; metadata: ScanMetadata };

/**
 * Persists one scan event through the atomic database functions.
 * Throws on failure; the caller decides how to log (never with identifiers).
 */
export async function recordScan(
  client: SupabaseClient<Database>,
  record: ScanRecord,
): Promise<void> {
  // Omitted (undefined) arguments use the SQL default, which is NULL.
  const m = record.metadata;
  const common = {
    p_qr_code_id: record.qrCodeId,
    p_scanned_at: record.scannedAt.toISOString(),
    p_country_code: m.countryCode ?? undefined,
    p_region: m.region ?? undefined,
    p_city: m.city ?? undefined,
    p_browser: m.browser ?? undefined,
    p_operating_system: m.operatingSystem ?? undefined,
    p_device_type: m.deviceType ?? undefined,
  };

  const { error } =
    record.kind === "human"
      ? await client.rpc("record_human_scan", { ...common, p_visitor_hash: record.visitorHash })
      : await client.rpc("record_bot_scan", common);

  if (error) {
    throw new Error(`Scan recording failed (${error.code ?? "unknown"})`);
  }
}
