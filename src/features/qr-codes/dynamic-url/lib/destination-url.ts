export const PRODUCTION_QR_HOST = "qr.yourcodingbro.com";
export const MAX_DESTINATION_URL_LENGTH = 2048;

export type DestinationUrlError =
  "empty" | "too_long" | "invalid" | "protocol" | "credentials" | "redirect_loop";

export type DestinationUrlResult =
  { ok: true; url: string } | { ok: false; error: DestinationUrlError };

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, "");
}

/**
 * Validates a destination URL. Only http/https are allowed, and URLs that
 * would point back at a QR redirect (redirect loops) are rejected.
 * The URL is never fetched; it is only used as a redirect target.
 *
 * @param qrBaseUrl the configured public QR base URL (e.g. https://qr.yourcodingbro.com)
 */
export function validateDestinationUrl(input: string, qrBaseUrl: string): DestinationUrlResult {
  const value = input.trim();
  if (!value) return { ok: false, error: "empty" };
  if (value.length > MAX_DESTINATION_URL_LENGTH) return { ok: false, error: "too_long" };

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: "invalid" };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "protocol" };
  }
  if (!url.hostname) return { ok: false, error: "invalid" };
  if (url.username || url.password) return { ok: false, error: "credentials" };

  const host = normalizeHost(url.hostname);
  if (host === PRODUCTION_QR_HOST) return { ok: false, error: "redirect_loop" };

  let base: URL | null = null;
  try {
    base = new URL(qrBaseUrl);
  } catch {
    base = null;
  }
  if (base && host === normalizeHost(base.hostname) && url.port === base.port) {
    let path = url.pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      // keep raw path
    }
    path = path.replace(/\/{2,}/g, "/").toLowerCase();
    if (path === "/r" || path.startsWith("/r/")) return { ok: false, error: "redirect_loop" };
  }

  return { ok: true, url: url.toString() };
}
