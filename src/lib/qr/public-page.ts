import { buildRedirectUrl } from "./create-slug";

/** QR types whose code opens a public page of this app instead of an external URL. */
export type QrPageType = "event" | "feedback";

const PAGE_PREFIX: Record<QrPageType, string> = { event: "/events/", feedback: "/feedback/" };

/** Path of the public page of an Event (/events/…) or Feedback (/feedback/…) code. */
export function publicQrPagePath(type: QrPageType, slug: string): string {
  return `${PAGE_PREFIX[type]}${encodeURIComponent(slug)}`;
}

/** Absolute URL of that public page (what the printed code of such a type opens). */
export function publicQrPageUrl(type: QrPageType, slug: string, baseUrl: string): string {
  return new URL(publicQrPagePath(type, slug), baseUrl).toString();
}

/**
 * What the QR image encodes, always an absolute URL: Dynamic URL codes go through the
 * /r/[slug] redirect; Event and Feedback codes open their public page directly.
 */
export function qrPayloadUrl(type: "url" | QrPageType, slug: string, baseUrl: string): string {
  return type === "url" ? buildRedirectUrl(slug, baseUrl) : publicQrPageUrl(type, slug, baseUrl);
}

/** "/events/AbCdEfGh12" -> { type: "event", slug }; null for every other path. */
export function matchPublicQrPage(pathname: string): { type: QrPageType; slug: string } | null {
  const m = /^\/(events|feedback)\/([A-Za-z0-9]{10})\/?$/.exec(pathname);
  if (!m) return null;
  return { type: m[1] === "events" ? "event" : "feedback", slug: m[2] };
}
