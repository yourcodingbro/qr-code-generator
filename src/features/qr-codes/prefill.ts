import { messages } from "@/config/messages";
import type { QrCode } from "@/features/qr-codes/types";
import { parseQrStyle, type QrStyle } from "@/lib/qr/qr-style";
import { campaignUtmValue, DEFAULT_UTM_MEDIUM, UTM_KEYS, type UtmKey } from "@/lib/qr/utm";

/** UTM values as form strings ("" = not configured). */
export type UtmFormValues = Record<UtmKey, string>;

export const EMPTY_UTM: UtmFormValues = Object.fromEntries(
  UTM_KEYS.map((k) => [k, ""]),
) as UtmFormValues;

/** UTM starting values for a brand-new code: utm_medium=qr, everything else blank. */
export const NEW_QR_UTM: UtmFormValues = { ...EMPTY_UTM, utm_medium: DEFAULT_UTM_MEDIUM };

export function utmFromRecord(record: Partial<Record<UtmKey, string | null>>): UtmFormValues {
  return Object.fromEntries(UTM_KEYS.map((k) => [k, record[k] ?? ""])) as UtmFormValues;
}

export type QrCreatePrefill = {
  name: string;
  destinationUrl: string;
  style?: QrStyle;
  campaignId: string | null;
  utm: UtmFormValues;
};

const NAME_MAX_LENGTH = 100;

/** Starting values for duplicating a code: everything but the slug and the scans. */
export function duplicatePrefill(qr: QrCode): QrCreatePrefill {
  const suffix = messages.qr.copySuffix;
  return {
    name: `${qr.name.slice(0, NAME_MAX_LENGTH - suffix.length)}${suffix}`,
    destinationUrl: qr.destination_url,
    style: parseQrStyle(qr.style),
    campaignId: qr.campaign_id,
    utm: utmFromRecord(qr),
  };
}

/** Starting values for a new code in a campaign; utm_campaign starts as the campaign name. */
export function campaignPrefill(campaign: {
  id: string;
  name: string;
  default_destination_url: string | null;
}): QrCreatePrefill {
  return {
    name: "",
    destinationUrl: campaign.default_destination_url ?? "",
    campaignId: campaign.id,
    utm: { ...NEW_QR_UTM, utm_campaign: campaignUtmValue(campaign.name) ?? "" },
  };
}
