import type { NextRequest, NextResponse } from "next/server";

import { captureScan } from "@/lib/analytics/capture-scan";
import { VISITOR_COOKIE_NAME, visitorCookieOptions } from "@/lib/analytics/identify-visitor";
import type { ScanRecord } from "@/lib/analytics/record-scan";
import { matchPublicQrPage, type QrPageType } from "@/lib/qr/public-page";

export type PageScanDeps = {
  /** The code behind a public page (only codes of that type). */
  findPage: (type: QrPageType, slug: string) => Promise<{ id: string; isActive: boolean } | null>;
  recordScan: (record: ScanRecord) => Promise<void>;
  /** Runs work after the response is sent (proxy: event.waitUntil). */
  schedule: (task: () => Promise<void>) => void;
  analyticsSecret: string | null;
  isProduction: boolean;
  log?: (message: string) => void;
};

/**
 * A real page load, not a prefetch or the app's own data fetch: browsers mark those with
 * Sec-Purpose / Sec-Fetch-Dest. Requests without these headers (older clients, bots) count,
 * as they do on /r/[slug].
 */
function isPageLoad(headers: Headers): boolean {
  const purpose = headers.get("sec-purpose") ?? headers.get("purpose") ?? "";
  if (/prefetch|prerender/i.test(purpose)) return false;
  const destination = headers.get("sec-fetch-dest");
  return destination === null || destination === "document";
}

/**
 * Records a scan when a visitor opens an Event (/events/<slug>) or Feedback
 * (/feedback/<slug>) page: those codes encode the page URL directly, so the page load is
 * the scan. Same rules as the /r/[slug] redirect (captureScan): bots apart, the visitor
 * cookie, nothing for unknown or switched-off codes. Never breaks the page: failures are
 * logged. The editor's preview renders the template in-app and never requests these URLs.
 */
export async function trackPublicPageScan(
  request: NextRequest,
  response: NextResponse,
  deps: PageScanDeps,
): Promise<void> {
  const log = deps.log ?? ((m: string) => console.error(m));
  if (request.method !== "GET") return;
  const page = matchPublicQrPage(request.nextUrl.pathname);
  if (!page || !isPageLoad(request.headers)) return;
  if (!deps.analyticsSecret) {
    log("[qr-page-scan] ANALYTICS_HASH_SECRET missing or invalid; analytics skipped");
    return;
  }

  let code: { id: string; isActive: boolean } | null;
  try {
    code = await deps.findPage(page.type, page.slug);
  } catch {
    log("[qr-page-scan] lookup failed");
    return;
  }
  if (!code?.isActive) return;

  const { record, cookieToSet } = captureScan(request, code.id, deps.analyticsSecret);
  if (cookieToSet) {
    response.cookies.set(VISITOR_COOKIE_NAME, cookieToSet, visitorCookieOptions(deps.isProduction));
  }
  const qrCodeId = code.id;
  deps.schedule(async () => {
    try {
      await deps.recordScan(record);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown error";
      log(`[qr-page-scan] analytics write failed for qr ${qrCodeId} (${record.kind}): ${reason}`);
    }
  });
}
