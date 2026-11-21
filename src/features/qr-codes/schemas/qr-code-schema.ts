import { z } from "zod";

import { messages } from "@/config/messages";
import { QR_SLUG_PATTERN } from "@/lib/qr/create-slug";
import { validateDestinationUrl } from "@/lib/qr/destination-url";
import { qrStyleSchema } from "@/lib/qr/qr-style";

/** Shared by the client form and the server actions. */
export function createQrCodeFormSchema(qrBaseUrl: string) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, { error: messages.qr.nameRequired })
      .max(100, { error: messages.qr.nameTooLong }),
    destinationUrl: z
      .string()
      .trim()
      .transform((value, ctx) => {
        const result = validateDestinationUrl(value, qrBaseUrl);
        if (!result.ok) {
          ctx.addIssue({ code: "custom", message: messages.destinationErrors[result.error] });
          return z.NEVER;
        }
        return result.url;
      }),
  });
}

/**
 * Creation form: details plus the chosen appearance and the client-generated
 * slug used for the live preview. Everything is re-validated on the server.
 */
export function createQrCodeCreateSchema(qrBaseUrl: string) {
  return createQrCodeFormSchema(qrBaseUrl).extend({
    slug: z.string().regex(QR_SLUG_PATTERN),
    style: qrStyleSchema,
  });
}

export type QrCodeCreateInput = z.input<ReturnType<typeof createQrCodeCreateSchema>>;
export type QrCodeCreateValues = z.output<ReturnType<typeof createQrCodeCreateSchema>>;

export type QrCodeFormInput = z.input<ReturnType<typeof createQrCodeFormSchema>>;
export type QrCodeFormValues = z.output<ReturnType<typeof createQrCodeFormSchema>>;

export const qrCodeIdSchema = z.uuid();

export const analyticsRangeSchema = z.enum(["7", "30"]).catch("7");
export const analyticsMetricSchema = z.enum(["daily_unique", "new"]).catch("daily_unique");
export const pageSchema = z.coerce.number().int().min(1).max(10_000).catch(1);
export const visitorKeySchema = z.string().regex(/^[a-f0-9]{32}$/);
