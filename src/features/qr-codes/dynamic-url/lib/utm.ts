import { z } from "zod";

import { kebabCase } from "@/lib/utils";

export const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

export type UtmKey = (typeof UTM_KEYS)[number];
/** Configured UTM values; null/empty means "not configured". */
export type UtmParams = Partial<Record<UtmKey, string | null>>;

export const UTM_VALUE_MAX_LENGTH = 200;

/** utm_medium every new QR code starts with (editable, and may be cleared). */
export const DEFAULT_UTM_MEDIUM = "qr";

/** Default utm_campaign for a campaign: its name in kebab-case; null if nothing is left. */
export function campaignUtmValue(campaignName: string): string | null {
  return kebabCase(campaignName, UTM_VALUE_MAX_LENGTH) || null;
}

/** Trimmed value or null; rejects control characters. */
export const utmValueSchema = z
  .string()
  .trim()
  .max(UTM_VALUE_MAX_LENGTH)
  .regex(/^[^\u0000-\u001f\u007f]*$/)
  .transform((v) => (v === "" ? null : v));

export const utmParamsSchema = z.object(
  Object.fromEntries(UTM_KEYS.map((k) => [k, utmValueSchema.nullable().optional()])) as Record<
    UtmKey,
    z.ZodOptional<z.ZodNullable<typeof utmValueSchema>>
  >,
);

function decodeKey(raw: string): string {
  try {
    return decodeURIComponent(raw.replace(/\+/g, " "));
  } catch {
    return raw;
  }
}

/**
 * The URL a visitor is redirected to: the base destination with the configured
 * UTM parameters. Used by both the editor preview and the /r/[slug] redirect.
 *
 * - No configured values: the base URL is returned unchanged.
 * - A configured key replaces every existing occurrence of that key.
 * - Blank fields leave existing parameters alone.
 * - Other query pairs keep their exact original encoding and order; the
 *   #fragment is preserved.
 */
export function buildDestinationUrl(baseUrl: string, utm: UtmParams | null | undefined): string {
  const configured = UTM_KEYS.flatMap((key) => {
    const value = utm?.[key]?.trim();
    return value ? [[key, value] as const] : [];
  });
  if (configured.length === 0) return baseUrl;

  const hashIndex = baseUrl.indexOf("#");
  const beforeHash = hashIndex === -1 ? baseUrl : baseUrl.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : baseUrl.slice(hashIndex);
  const queryIndex = beforeHash.indexOf("?");
  const path = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : beforeHash.slice(queryIndex + 1);

  const replaced = new Set<string>(configured.map(([key]) => key));
  const kept = query
    .split("&")
    .filter((pair) => pair !== "" && !replaced.has(decodeKey(pair.split("=")[0])));
  const added = configured.map(([key, value]) => `${key}=${encodeURIComponent(value)}`);

  return `${path}?${[...kept, ...added].join("&")}${hash}`;
}
