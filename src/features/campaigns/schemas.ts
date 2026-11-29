import { z } from "zod";

import { messages } from "@/config/messages";
import { validateDestinationUrl } from "@/features/qr-codes/dynamic-url/lib/destination-url";

/** Shared by the campaign form (client) and the campaign actions (server). */
export function createCampaignSchema(qrBaseUrl: string) {
  const t = messages.campaigns;
  return z.object({
    name: z.string().trim().min(1, { error: t.nameRequired }).max(100, { error: t.nameTooLong }),
    // Optional; the same rules as a QR destination (http/https, no redirect loops).
    defaultDestinationUrl: z
      .string()
      .trim()
      .optional()
      .transform((value, ctx) => {
        if (!value) return null;
        const result = validateDestinationUrl(value, qrBaseUrl);
        if (!result.ok) {
          ctx.addIssue({ code: "custom", message: messages.destinationErrors[result.error] });
          return z.NEVER;
        }
        return result.url;
      }),
  });
}

export type CampaignFormInput = z.input<ReturnType<typeof createCampaignSchema>>;
export type CampaignFormValues = z.output<ReturnType<typeof createCampaignSchema>>;

export const campaignIdSchema = z.uuid();
