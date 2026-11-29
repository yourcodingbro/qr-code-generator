import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createCookieIdentity } from "@/lib/analytics/visitor-hash";
import type { ScanRecord } from "@/lib/analytics/record-scan";
import { trackPublicPageScan, type PageScanDeps } from "@/lib/analytics/track-page-scan";
import { matchPublicQrPage, qrPayloadUrl } from "@/lib/qr/public-page";

const SECRET = "test-secret-test-secret-test-secret-1234";
const SLUG = "a8K2mP7xQs";
const QR_ID = "11111111-1111-4111-8111-111111111111";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

let recorded: ScanRecord[];
let tasks: (() => Promise<void>)[];
let lookups: string[];

function deps(overrides: Partial<PageScanDeps> = {}): PageScanDeps {
  return {
    findPage: vi.fn(async (type, slug) => {
      lookups.push(`${type}:${slug}`);
      return { id: QR_ID, isActive: true };
    }),
    recordScan: vi.fn(async (r: ScanRecord) => {
      recorded.push(r);
    }),
    schedule: (task) => {
      tasks.push(task);
    },
    analyticsSecret: SECRET,
    isProduction: true,
    log: () => {},
    ...overrides,
  };
}

function request(path: string, headers: Record<string, string> = {}, method = "GET") {
  return new NextRequest(`https://qr.yourcodingbro.com${path}`, { headers, method });
}

async function track(req: NextRequest, d = deps()) {
  const response = NextResponse.next();
  await trackPublicPageScan(req, response, d);
  for (const t of tasks) await t();
  return response;
}

beforeEach(() => {
  recorded = [];
  tasks = [];
  lookups = [];
});

describe("QR payload URLs", () => {
  it("encodes absolute URLs: /r/ for Dynamic URL, the public page for the others", () => {
    const base = "https://qr.yourcodingbro.com";
    expect(qrPayloadUrl("url", SLUG, base)).toBe(`${base}/r/${SLUG}`);
    expect(qrPayloadUrl("event", SLUG, base)).toBe(`${base}/events/${SLUG}`);
    expect(qrPayloadUrl("feedback", SLUG, base)).toBe(`${base}/feedback/${SLUG}`);
  });

  it("recognises only the public page paths", () => {
    expect(matchPublicQrPage(`/events/${SLUG}`)).toEqual({ type: "event", slug: SLUG });
    expect(matchPublicQrPage(`/feedback/${SLUG}`)).toEqual({ type: "feedback", slug: SLUG });
    expect(matchPublicQrPage(`/events/${SLUG}/calendar.ics`)).toBeNull();
    expect(matchPublicQrPage(`/r/${SLUG}`)).toBeNull();
    expect(matchPublicQrPage(`/events/short`)).toBeNull();
  });
});

describe("trackPublicPageScan", () => {
  it("records a human scan of an event page, with the same visitor cookie as /r", async () => {
    const res = await track(
      request(`/events/${SLUG}`, {
        "user-agent": IPHONE,
        "x-real-ip": "203.0.113.7",
        "sec-fetch-dest": "document",
      }),
    );
    expect(lookups).toEqual([`event:${SLUG}`]);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ kind: "human", qrCodeId: QR_ID });
    expect(res.cookies.get("qr_visitor")?.value).toBe(
      createCookieIdentity(SECRET, "203.0.113.7", IPHONE),
    );
  });

  it("records bots as bot scans (as on /r) and feedback pages too", async () => {
    await track(request(`/feedback/${SLUG}`, { "user-agent": GOOGLEBOT }));
    expect(lookups).toEqual([`feedback:${SLUG}`]);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ kind: "bot", qrCodeId: QR_ID });
  });

  it("ignores prefetches, the app's own fetches, other methods and other paths", async () => {
    for (const req of [
      request(`/events/${SLUG}`, { "user-agent": IPHONE, "sec-purpose": "prefetch" }),
      request(`/events/${SLUG}`, { "user-agent": IPHONE, "sec-fetch-dest": "empty" }),
      request(`/events/${SLUG}`, { "user-agent": IPHONE }, "HEAD"),
      request(`/events/${SLUG}/calendar.ics`, { "user-agent": IPHONE }),
      request(`/dashboard/qr-codes`, { "user-agent": IPHONE }),
    ]) {
      await track(req);
    }
    expect(lookups).toEqual([]);
    expect(recorded).toEqual([]);
  });

  it("records nothing for unknown or switched-off codes, and survives lookup errors", async () => {
    await track(
      request(`/events/${SLUG}`, { "user-agent": IPHONE }),
      deps({ findPage: async () => null }),
    );
    await track(
      request(`/events/${SLUG}`, { "user-agent": IPHONE }),
      deps({ findPage: async () => ({ id: QR_ID, isActive: false }) }),
    );
    await track(
      request(`/events/${SLUG}`, { "user-agent": IPHONE }),
      deps({
        findPage: async () => {
          throw new Error("db down");
        },
      }),
    );
    expect(recorded).toEqual([]);
  });

  it("skips analytics without a secret", async () => {
    const res = await track(
      request(`/events/${SLUG}`, { "user-agent": IPHONE }),
      deps({ analyticsSecret: null }),
    );
    expect(lookups).toEqual([]);
    expect(res.cookies.get("qr_visitor")).toBeUndefined();
  });
});
