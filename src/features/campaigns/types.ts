import type { Tables } from "@/types/database";

export type Campaign = Tables<"campaigns">;

export type CampaignListItem = {
  id: string;
  name: string;
  createdAt: string;
  qrCount: number;
  /** All-time human scans across the campaign's codes. */
  scanCount: number;
};

/** A QR code the user may add to a campaign (one that is not in any campaign). */
export type AssignableQrCode = { id: string; name: string };
