import { z } from "zod";

import { messages } from "@/config/messages";
import {
  destinationUrlSchema,
  utmFormSchema,
  utmPatchSchema,
} from "@/features/qr-codes/dynamic-url/schema";
import { eventFormSchema } from "@/features/qr-codes/events/schema";
import { feedbackContentSchema } from "@/features/qr-codes/feedback/schema";
import type { QrType } from "@/features/qr-codes/types";
import { QR_SLUG_PATTERN } from "@/lib/qr/create-slug";
import { qrStyleSchema } from "@/lib/qr/qr-style";

export const qrNameSchema = z
  .string()
  .trim()
  .min(1, { error: messages.qr.nameRequired })
  .max(100, { error: messages.qr.nameTooLong });

/** Type-specific settings shown in the editor's data section. */
function typeFields(type: QrType, qrBaseUrl: string) {
  switch (type) {
    case "url":
      return { destinationUrl: destinationUrlSchema(qrBaseUrl), utm: utmFormSchema };
    case "event":
      return { event: eventFormSchema };
    case "feedback":
      return { feedback: feedbackContentSchema };
  }
}

/** The edit form of one code (name + its type's settings + appearance). */
export function createQrCodeFormSchema(qrBaseUrl: string, type: QrType = "url") {
  return z.object({
    name: qrNameSchema,
    style: qrStyleSchema,
    ...typeFields(type, qrBaseUrl),
  });
}

const campaignIdField = z
  .union([z.literal(""), z.uuid()])
  .nullable()
  .optional()
  .transform((v) => v || null);

const createBase = {
  name: qrNameSchema,
  slug: z.string().regex(QR_SLUG_PATTERN),
  style: qrStyleSchema,
  /** Optional campaign; the database only accepts the owner's own campaigns. */
  campaignId: campaignIdField,
  // Event and Feedback codes keep UTM values too (campaign assignment sets utm_campaign).
  utm: utmFormSchema,
};

/** Server-side creation input: any of the three types (re-validated on the server). */
export function createQrCodeCreateSchema(qrBaseUrl: string) {
  return z.discriminatedUnion("type", [
    z.object({
      ...createBase,
      type: z.literal("url"),
      destinationUrl: destinationUrlSchema(qrBaseUrl),
    }),
    z.object({ ...createBase, type: z.literal("event"), event: eventFormSchema }),
    z.object({ ...createBase, type: z.literal("feedback"), feedback: feedbackContentSchema }),
  ]);
}

export type QrCodeCreateInput = z.input<ReturnType<typeof createQrCodeCreateSchema>>;
export type QrCodeCreateValues = z.output<ReturnType<typeof createQrCodeCreateSchema>>;

/**
 * Edit payload: only the fields the user changed (details and/or appearance, saved
 * together). Absent keys stay absent, so a name-only edit never rewrites other columns.
 * `event` / `feedback` replace that type's page content as a whole.
 */
export function createQrCodeUpdateSchema(qrBaseUrl: string) {
  return z
    .object({
      name: qrNameSchema.optional(),
      destinationUrl: destinationUrlSchema(qrBaseUrl).optional(),
      utm: utmPatchSchema.optional(),
      /** The full appearance, when it changed (validated like on creation). */
      style: qrStyleSchema.optional(),
      event: eventFormSchema.optional(),
      feedback: feedbackContentSchema.optional(),
    })
    .strict();
}

export type QrCodeUpdateInput = z.input<ReturnType<typeof createQrCodeUpdateSchema>>;

export const qrCodeIdSchema = z.uuid();
