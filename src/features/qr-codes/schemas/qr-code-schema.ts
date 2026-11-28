import { z } from "zod";

import { messages } from "@/config/messages";
import { QR_SLUG_PATTERN } from "@/lib/qr/create-slug";
import { validateDestinationUrl } from "@/lib/qr/destination-url";
import { qrStyleSchema } from "@/lib/qr/qr-style";
import { UTM_KEYS, utmValueSchema, type UtmKey } from "@/lib/qr/utm";

const utmField = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const parsed = utmValueSchema.safeParse(v ?? "");
    if (!parsed.success) {
      ctx.addIssue({ code: "custom", message: messages.utm.invalid });
      return z.NEVER;
    }
    return parsed.data;
  });

/** Optional UTM values; blanks become null (not configured). */
export const utmFormSchema = z
  .object(Object.fromEntries(UTM_KEYS.map((k) => [k, utmField])) as Record<UtmKey, typeof utmField>)
  .prefault({});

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
    utm: utmFormSchema,
  });
}

/**
 * Edit payload: only the fields the user changed (details and/or appearance, saved
 * together). Absent keys stay absent, so a name-only edit never rewrites other columns.
 */
export function createQrCodeUpdateSchema(qrBaseUrl: string) {
  const full = createQrCodeFormSchema(qrBaseUrl).shape;
  return z
    .object({
      name: full.name.optional(),
      destinationUrl: full.destinationUrl.optional(),
      utm: z
        .object(
          Object.fromEntries(UTM_KEYS.map((k) => [k, utmField.optional()])) as Record<
            UtmKey,
            z.ZodOptional<typeof utmField>
          >,
        )
        .optional(),
      /** The full appearance, when it changed (validated like on creation). */
      style: qrStyleSchema.optional(),
    })
    .strict();
}

export type QrCodeUpdateInput = z.input<ReturnType<typeof createQrCodeUpdateSchema>>;

/**
 * Creation form: details plus the chosen appearance and the client-generated
 * slug used for the live preview. Everything is re-validated on the server.
 */
export function createQrCodeCreateSchema(qrBaseUrl: string) {
  return createQrCodeFormSchema(qrBaseUrl).extend({
    slug: z.string().regex(QR_SLUG_PATTERN),
    style: qrStyleSchema,
    /** Optional campaign; the database only accepts the owner's own campaigns. */
    campaignId: z
      .union([z.literal(""), z.uuid()])
      .nullable()
      .optional()
      .transform((v) => v || null),
  });
}

export type QrCodeCreateInput = z.input<ReturnType<typeof createQrCodeCreateSchema>>;
export type QrCodeCreateValues = z.output<ReturnType<typeof createQrCodeCreateSchema>>;

export type QrCodeFormInput = z.input<ReturnType<typeof createQrCodeFormSchema>>;
export type QrCodeFormValues = z.output<ReturnType<typeof createQrCodeFormSchema>>;

export const qrCodeIdSchema = z.uuid();
