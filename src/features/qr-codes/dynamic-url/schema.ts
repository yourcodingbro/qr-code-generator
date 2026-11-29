import { z } from "zod";

import { messages } from "@/config/messages";

import { validateDestinationUrl } from "./lib/destination-url";
import { UTM_KEYS, utmValueSchema, type UtmKey } from "./lib/utm";

/** The external destination of a Dynamic URL code (http/https, no loops to the short link). */
export function destinationUrlSchema(qrBaseUrl: string) {
  return z
    .string()
    .trim()
    .transform((value, ctx) => {
      const result = validateDestinationUrl(value, qrBaseUrl);
      if (!result.ok) {
        ctx.addIssue({ code: "custom", message: messages.destinationErrors[result.error] });
        return z.NEVER;
      }
      return result.url;
    });
}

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

/** Only the submitted UTM keys (edit patches): absent keys stay absent. */
export const utmPatchSchema = z.object(
  Object.fromEntries(UTM_KEYS.map((k) => [k, utmField.optional()])) as Record<
    UtmKey,
    z.ZodOptional<typeof utmField>
  >,
);
