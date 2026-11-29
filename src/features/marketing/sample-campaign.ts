import { messages } from "@/config/messages";
import type { DashboardQrRow } from "@/features/dashboard/overview";

const t = messages.landing;

/** Clearly labelled sample data for the landing page (never real user data). */
export const SAMPLE_QR_ROWS: DashboardQrRow[] = t.sampleRows.map((row, i) => ({
  id: `sample-${i + 1}`,
  name: row.name,
  type: "url",
  destinationUrl: t.sampleDestination,
  createdAt: row.createdAt,
  isActive: true,
  campaignId: null,
  scanCount: row.scans,
}));

export const SAMPLE_NOW = new Date(t.sampleNow);

// Valid 10-character slugs, so the sample QR codes really encode /r/ links.
export const SAMPLE_FLYER_URL = "https://qr.yourcodingbro.com/r/Tavasz2026";
export const SAMPLE_SIGN_URL = "https://qr.yourcodingbro.com/r/TavaszBolt";
