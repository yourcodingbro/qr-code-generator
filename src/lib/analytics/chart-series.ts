import { formatDayLabel } from "@/lib/format";

export type ChartPoint = { day: string; label: string; value: number };

/** Prepares database series rows for rendering. Missing days count as zero. */
export function toChartData(points: { day: string; value: number }[]): ChartPoint[] {
  return points.map((p) => ({
    day: p.day,
    label: formatDayLabel(p.day),
    value: Number.isFinite(p.value) ? p.value : 0,
  }));
}

export function hasAnyValue(points: { value: number }[]): boolean {
  return points.some((p) => p.value > 0);
}
