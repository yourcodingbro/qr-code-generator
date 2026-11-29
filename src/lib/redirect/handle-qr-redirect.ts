import { NextResponse, type NextRequest } from "next/server";

import { captureScan } from "@/lib/analytics/capture-scan";
import { VISITOR_COOKIE_NAME, visitorCookieOptions } from "@/lib/analytics/identify-visitor";
import type { ScanRecord } from "@/lib/analytics/record-scan";
import { isValidQrSlug } from "@/lib/qr/create-slug";
import { validateDestinationUrl } from "@/features/qr-codes/dynamic-url/lib/destination-url";
import { buildDestinationUrl, type UtmParams } from "@/features/qr-codes/dynamic-url/lib/utm";

/** A Dynamic URL code (/r/[slug] is reserved for them; Event and Feedback codes encode
 *  their public page URL directly). */
export type RedirectQrCode = {
  id: string;
  destinationUrl: string;
  /** Configured UTM parameters; applied to the destination on every redirect. */
  utm?: UtmParams;
  isActive: boolean;
};

export type RedirectDeps = {
  findQrCodeBySlug: (slug: string) => Promise<RedirectQrCode | null>;
  recordScan: (record: ScanRecord) => Promise<void>;
  /** Runs work after the response is sent (Next.js `after`). */
  schedule: (task: () => Promise<void>) => void;
  analyticsSecret: string | null;
  qrBaseUrl: string;
  isProduction: boolean;
  log?: (message: string) => void;
};

const NO_STORE = "no-store";

function unavailableResponse(status: 404 | 410 | 503, message: string): NextResponse {
  const html = `<!doctype html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>QR-kód nem elérhető</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1120;color:#e2e8f0;font-family:system-ui,sans-serif;padding:16px}main{max-width:28rem;text-align:center}h1{font-size:1.25rem;margin:0 0 .5rem}p{color:#94a3b8;margin:0}</style></head><body><main><h1>Ez a QR-kód nem elérhető</h1><p>${message}</p></main></body></html>`;
  return new NextResponse(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": NO_STORE,
      "X-Robots-Tag": "noindex",
    },
  });
}

export async function handleQrRedirect(
  request: NextRequest,
  slug: string,
  deps: RedirectDeps,
): Promise<NextResponse> {
  const log = deps.log ?? ((m: string) => console.error(m));

  if (!isValidQrSlug(slug)) {
    return unavailableResponse(404, "A hivatkozás érvénytelen.");
  }

  let qrCode: RedirectQrCode | null;
  try {
    qrCode = await deps.findQrCodeBySlug(slug);
  } catch {
    log("[qr-redirect] lookup failed");
    return unavailableResponse(503, "Átmeneti hiba történt. Kérjük, próbáld újra később.");
  }

  if (!qrCode) {
    return unavailableResponse(404, "A keresett QR-kód nem létezik.");
  }
  if (!qrCode.isActive) {
    return unavailableResponse(410, "Ezt a QR-kódot a tulajdonosa kikapcsolta.");
  }

  // Defense in depth: re-validate the stored destination before redirecting.
  const destination = validateDestinationUrl(qrCode.destinationUrl, deps.qrBaseUrl);
  if (!destination.ok) {
    log(`[qr-redirect] stored destination rejected (${destination.error}) for qr ${qrCode.id}`);
    return unavailableResponse(404, "A QR-kód célcíme érvénytelen.");
  }

  // Same builder as the editor preview, so the preview and the real redirect agree.
  const response = NextResponse.redirect(buildDestinationUrl(destination.url, qrCode.utm), 302);
  response.headers.set("Cache-Control", NO_STORE);

  if (!deps.analyticsSecret) {
    log("[qr-redirect] ANALYTICS_HASH_SECRET missing or invalid; analytics skipped");
    return response;
  }

  // Same scan rules as the public Event and Feedback pages.
  const { record, cookieToSet } = captureScan(request, qrCode.id, deps.analyticsSecret);
  if (cookieToSet) {
    response.cookies.set(VISITOR_COOKIE_NAME, cookieToSet, visitorCookieOptions(deps.isProduction));
  }
  const qrCodeId = qrCode.id;

  deps.schedule(async () => {
    try {
      await deps.recordScan(record);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown error";
      log(`[qr-redirect] analytics write failed for qr ${qrCodeId} (${record.kind}): ${reason}`);
    }
  });

  return response;
}
