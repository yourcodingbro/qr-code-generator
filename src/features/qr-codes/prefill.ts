import { messages } from "@/config/messages";
import {
  NEW_QR_UTM,
  utmFromRecord,
  type UtmFormValues,
} from "@/features/qr-codes/dynamic-url/prefill";
import { campaignUtmValue } from "@/features/qr-codes/dynamic-url/lib/utm";
import {
  defaultEventForm,
  eventFormFromContent,
  parseEventContent,
  type EventFormInput,
} from "@/features/qr-codes/events/schema";
import {
  defaultFeedbackForm,
  parseFeedbackContent,
  type FeedbackFormInput,
} from "@/features/qr-codes/feedback/schema";
import { qrTypeOf, type QrCode, type QrType } from "@/features/qr-codes/types";
import { parseQrStyle, type QrStyle } from "@/lib/qr/qr-style";

/** Starting values of the create form (all types; only the chosen type's part is used). */
export type QrCreatePrefill = {
  type: QrType;
  name: string;
  destinationUrl: string;
  style?: QrStyle;
  campaignId: string | null;
  utm: UtmFormValues;
  event: EventFormInput;
  feedback: FeedbackFormInput;
};

const NAME_MAX_LENGTH = 100;

export function emptyPrefill(type: QrType): QrCreatePrefill {
  return {
    type,
    name: "",
    destinationUrl: "",
    campaignId: null,
    utm: NEW_QR_UTM,
    event: defaultEventForm(),
    feedback: defaultFeedbackForm(),
  };
}

/** Starting values for duplicating a code: everything but the slug, scans and responses. */
export function duplicatePrefill(qr: QrCode): QrCreatePrefill {
  const suffix = messages.qr.copySuffix;
  const event = parseEventContent(qr.content);
  const feedback = parseFeedbackContent(qr.content);
  return {
    ...emptyPrefill(qrTypeOf(qr)),
    name: `${qr.name.slice(0, NAME_MAX_LENGTH - suffix.length)}${suffix}`,
    destinationUrl: qr.destination_url ?? "",
    style: parseQrStyle(qr.style),
    campaignId: qr.campaign_id,
    utm: utmFromRecord(qr),
    ...(event && { event: eventFormFromContent(event) }),
    ...(feedback && { feedback }),
  };
}

/** Starting values for a new code in a campaign; utm_campaign starts as the campaign name. */
export function campaignPrefill(
  campaign: { id: string; name: string; default_destination_url: string | null },
  type: QrType = "url",
): QrCreatePrefill {
  return {
    ...emptyPrefill(type),
    destinationUrl: campaign.default_destination_url ?? "",
    campaignId: campaign.id,
    utm: { ...NEW_QR_UTM, utm_campaign: campaignUtmValue(campaign.name) ?? "" },
  };
}
