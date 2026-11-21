import type { Tables } from "@/types/database";

export type QrCode = Tables<"qr_codes">;
/** List rows omit the (possibly large) style column. */
export type QrCodeListItem = Omit<QrCode, "style">;

export type AnalyticsRange = "7" | "30";
export type AnalyticsMetric = "daily_unique" | "new";

export type QrSummary = {
  totalOpenings: number;
  uniqueVisitors: number;
  todayUniqueVisitors: number;
  returningVisitors: number;
};

export type DailyPoint = { day: string; value: number };

export type VisitorRow = {
  visitorKey: string;
  openingCount: number;
  firstOpenedAt: string;
  lastOpenedAt: string;
  deviceType: string | null;
  operatingSystem: string | null;
  countryCode: string | null;
};

export type VisitorEvent = {
  scannedAt: string;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  browser: string | null;
  operatingSystem: string | null;
  deviceType: string | null;
};

export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };
