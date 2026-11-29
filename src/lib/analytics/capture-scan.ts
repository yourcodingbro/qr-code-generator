import { geolocation, ipAddress } from "@vercel/functions";
import type { NextRequest } from "next/server";

import { identifyVisitor, VISITOR_COOKIE_NAME } from "@/lib/analytics/identify-visitor";
import { isBotRequest, parseUserAgent } from "@/lib/analytics/parse-user-agent";
import type { ScanMetadata, ScanRecord } from "@/lib/analytics/record-scan";
import { trimToNull } from "@/lib/string";

const GEO_FIELD_MAX_LENGTH = 128;

/**
 * The scan record of one request, under the same rules everywhere a code is opened
 * (/r/[slug] redirect, /events/… and /feedback/… pages): bots are recorded as bot scans,
 * humans with an anonymous visitor identity (cookie, else a keyed hash of IP + user agent).
 * Captures every request value synchronously, so the write can run after the response.
 */
export function captureScan(
  request: NextRequest,
  qrCodeId: string,
  analyticsSecret: string,
): { record: ScanRecord; cookieToSet: string | null } {
  const userAgent = request.headers.get("user-agent") ?? "";
  const geo = geolocation(request);
  const ua = parseUserAgent(userAgent);
  const metadata: ScanMetadata = {
    countryCode: trimToNull(geo.country, GEO_FIELD_MAX_LENGTH),
    region: trimToNull(geo.countryRegion, GEO_FIELD_MAX_LENGTH),
    city: trimToNull(geo.city, GEO_FIELD_MAX_LENGTH),
    browser: ua.browser,
    operatingSystem: ua.operatingSystem,
    deviceType: ua.deviceType,
  };
  const scannedAt = new Date();

  if (isBotRequest(userAgent)) {
    return { record: { kind: "bot", qrCodeId, scannedAt, metadata }, cookieToSet: null };
  }
  const identity = identifyVisitor({
    secret: analyticsSecret,
    cookieValue: request.cookies.get(VISITOR_COOKIE_NAME)?.value,
    ip: ipAddress(request),
    userAgent,
  });
  return {
    record: { kind: "human", qrCodeId, scannedAt, visitorHash: identity.visitorHash, metadata },
    cookieToSet: identity.cookieToSet,
  };
}
