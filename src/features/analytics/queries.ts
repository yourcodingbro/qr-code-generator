import "server-only";

import { requireUser } from "@/features/auth/queries";
import type {
  AnalyticsMetric,
  AnalyticsRange,
  DailyPoint,
  QrSummary,
  VisitorEvent,
  VisitorRow,
} from "@/features/analytics/types";
import { createSupabaseServerClient } from "@/supabase/server";

// All aggregation happens in PostgreSQL. Each RPC verifies ownership and
// filters is_bot = false; RLS additionally hides other users' events.

export const VISITORS_PAGE_SIZE = 20;

function fail(what: string, code: string | undefined): never {
  throw new Error(`Failed to load ${what} (${code ?? "unknown"})`);
}

export async function getQrSummary(qrCodeId: string): Promise<QrSummary> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_qr_summary", { p_qr_code_id: qrCodeId });
  if (error) fail("summary", error.code);
  const row = data[0];
  return {
    totalOpenings: Number(row?.total_openings ?? 0),
    uniqueVisitors: Number(row?.unique_visitors ?? 0),
    todayUniqueVisitors: Number(row?.today_unique_visitors ?? 0),
    returningVisitors: Number(row?.returning_visitors ?? 0),
  };
}

export async function getQrDailySeries(
  qrCodeId: string,
  range: AnalyticsRange,
  metric: AnalyticsMetric,
): Promise<DailyPoint[]> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_qr_daily_series", {
    p_qr_code_id: qrCodeId,
    p_days: Number(range),
    p_metric: metric,
  });
  if (error) fail("series", error.code);
  return data.map((r) => ({ day: r.day, value: Number(r.value) }));
}

export async function getQrVisitors(
  qrCodeId: string,
  page: number,
): Promise<{ rows: VisitorRow[]; total: number }> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_qr_visitors", {
    p_qr_code_id: qrCodeId,
    p_limit: VISITORS_PAGE_SIZE,
    p_offset: (page - 1) * VISITORS_PAGE_SIZE,
  });
  if (error) fail("visitors", error.code);
  return {
    total: Number(data[0]?.total_count ?? 0),
    rows: data.map((r) => ({
      visitorKey: r.visitor_key,
      openingCount: Number(r.opening_count),
      firstOpenedAt: r.first_opened_at,
      lastOpenedAt: r.last_opened_at,
      deviceType: r.device_type,
      operatingSystem: r.operating_system,
      countryCode: r.country_code,
    })),
  };
}

export async function getQrVisitorHistory(
  qrCodeId: string,
  visitorKey: string,
): Promise<VisitorEvent[]> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_qr_visitor_history", {
    p_qr_code_id: qrCodeId,
    p_visitor_key: visitorKey,
  });
  if (error) fail("visitor history", error.code);
  return data.map((r) => ({
    scannedAt: r.scanned_at,
    countryCode: r.country_code,
    region: r.region,
    city: r.city,
    browser: r.browser,
    operatingSystem: r.operating_system,
    deviceType: r.device_type,
  }));
}
