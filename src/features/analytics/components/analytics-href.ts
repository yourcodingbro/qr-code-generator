import type { AnalyticsMetric, AnalyticsRange } from "@/features/analytics/types";

export type AnalyticsState = {
  range: AnalyticsRange;
  metric: AnalyticsMetric;
  page: number;
  visitor?: string | null;
};

/** Builds an analytics URL, omitting default values to keep links clean. */
export function analyticsHref(qrCodeId: string, state: AnalyticsState): string {
  const params = new URLSearchParams();
  if (state.range !== "7") params.set("range", state.range);
  if (state.metric !== "daily_unique") params.set("metric", state.metric);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.visitor) params.set("visitor", state.visitor);
  const query = params.toString();
  return `/dashboard/qr-codes/${qrCodeId}/analytics${query ? `?${query}` : ""}`;
}
