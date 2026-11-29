import { messages } from "@/config/messages";
import { qrTargetLabel } from "@/features/qr-codes/types";
import type { DashboardQrRow } from "@/features/dashboard/overview";
import { isoDateInAppTimeZone } from "@/lib/format";
import { buildDestinationUrl, type UtmParams } from "@/features/qr-codes/dynamic-url/lib/utm";
import { kebabCase } from "@/lib/utils";

export type CampaignReportRow = {
  name: string;
  /** Destination as visitors reach it: base URL plus the configured UTM parameters. */
  destinationUrl: string;
  scanCount: number;
  createdAt: string;
};

export type CampaignReport = {
  campaignName: string;
  generatedAt: Date;
  totalQrCodes: number;
  totalScans: number;
  /** Same order as the campaign page: all-time scans desc, newest first on ties. */
  rows: CampaignReportRow[];
};

/** Applies each code's UTM settings while keeping the ranked order and every row. */
export function buildReportRows(
  ranked: readonly DashboardQrRow[],
  utmById: ReadonlyMap<string, UtmParams>,
): CampaignReportRow[] {
  return ranked.map((row) => ({
    name: row.name,
    // Event and Feedback codes open a page: the report names it instead of a URL.
    destinationUrl: row.destinationUrl
      ? buildDestinationUrl(row.destinationUrl, utmById.get(row.id))
      : qrTargetLabel(row.type, null, messages.qrTypes),
    scanCount: row.scanCount,
    createdAt: row.createdAt,
  }));
}

/** e.g. "karacsonyi-akcio-qr-riport-2026-11-28.pdf" (date in the app time zone). */
export function reportFileName(campaignName: string, date: Date): string {
  const t = messages.campaigns.report;
  const name = kebabCase(campaignName, 60) || t.fallbackName;
  return `${name}-${t.fileSuffix}-${isoDateInAppTimeZone(date)}.pdf`;
}
