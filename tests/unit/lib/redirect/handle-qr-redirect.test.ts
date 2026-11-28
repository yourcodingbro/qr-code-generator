import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createCookieIdentity, deriveVisitorHash } from "@/lib/analytics/visitor-hash";
import type { ScanRecord } from "@/lib/analytics/record-scan";

import {
  handleQrRedirect,
  type RedirectDeps,
  type RedirectQrCode,
} from "@/lib/redirect/handle-qr-redirect";

const SECRET = "test-secret-test-secret-test-secret-1234";
const SLUG = "a8K2mP7xQs";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const ACTIVE: RedirectQrCode = {
  id: "11111111-1111-4111-8111-111111111111",
  destinationUrl: "https://yourcodingbro.com/contact",
  isActive: true,
};

function request(headers: Record<string, string> = {}) {
  return new NextRequest(`https://qr.yourcodingbro.com/r/${SLUG}`, { headers });
}

let recorded: ScanRecord[];
let tasks: (() => Promise<void>)[];
let logs: string[];

function deps(overrides: Partial<RedirectDeps> = {}): RedirectDeps {
  return {
    findQrCodeBySlug: vi.fn(async () => ACTIVE),
    recordScan: vi.fn(async (r: ScanRecord) => {
      recorded.push(r);
    }),
    schedule: (task) => {
      tasks.push(task);
    },
    analyticsSecret: SECRET,
    qrBaseUrl: "https://qr.yourcodingbro.com",
    isProduction: true,
    log: (m) => logs.push(m),
    ...overrides,
  };
}

async function runScheduled() {
  for (const t of tasks) await t();
}

beforeEach(() => {
  recorded = [];
  tasks = [];
  logs = [];
});

describe("handleQrRedirect", () => {
  it("redirects humans with 302, no-store and a visitor cookie", async () => {
    const res = await handleQrRedirect(
      request({
        "user-agent": IPHONE,
        "x-real-ip": "203.0.113.7",
        "x-vercel-ip-country": "HU",
        "x-vercel-ip-country-region": "BU",
        "x-vercel-ip-city": "Budapest",
        "x-vercel-ip-latitude": "47.5",
        "x-vercel-ip-postal-code": "1051",
      }),
      SLUG,
      deps(),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://yourcodingbro.com/contact");
    expect(res.headers.get("cache-control")).toBe("no-store");

    const cookie = createCookieIdentity(SECRET, "203.0.113.7", IPHONE);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`qr_visitor=${cookie}`);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=lax/i);
    expect(setCookie).toMatch(/Max-Age=31536000/);

    // Analytics runs after the response.
    expect(recorded).toHaveLength(0);
    await runScheduled();
    expect(recorded).toHaveLength(1);
    const record = recorded[0];
    expect(record.kind).toBe("human");
    if (record.kind !== "human") return;
    expect(record.visitorHash).toBe(deriveVisitorHash(SECRET, cookie));
    expect(record.metadata).toEqual({
      countryCode: "HU",
      region: "BU",
      city: "Budapest",
      browser: "Safari",
      operatingSystem: "iOS",
      deviceType: "mobile",
    });
    // Neither the raw IP nor coordinates/postal codes reach the record.
    expect(JSON.stringify(record)).not.toMatch(/203\.0\.113\.7|47\.5|1051/);
  });

  it("reuses an existing visitor cookie without setting a new one", async () => {
    const cookie = createCookieIdentity(SECRET, "198.51.100.1", IPHONE);
    const res = await handleQrRedirect(
      request({ "user-agent": IPHONE, cookie: `qr_visitor=${cookie}` }),
      SLUG,
      deps(),
    );
    expect(res.headers.get("set-cookie")).toBeNull();
    await runScheduled();
    expect(recorded[0]).toMatchObject({
      kind: "human",
      visitorHash: deriveVisitorHash(SECRET, cookie),
    });
  });

  it("records bots as bot events without a visitor or cookie, and still redirects", async () => {
    const res = await handleQrRedirect(request({ "user-agent": GOOGLEBOT }), SLUG, deps());
    expect(res.status).toBe(302);
    expect(res.headers.get("set-cookie")).toBeNull();
    await runScheduled();
    expect(recorded).toHaveLength(1);
    expect(recorded[0].kind).toBe("bot");
    expect(recorded[0]).not.toHaveProperty("visitorHash");
  });

  it("treats a missing User-Agent as a bot and handles missing Vercel headers", async () => {
    const res = await handleQrRedirect(request(), SLUG, deps());
    expect(res.status).toBe(302);
    await runScheduled();
    expect(recorded[0]).toMatchObject({
      kind: "bot",
      metadata: {
        countryCode: null,
        region: null,
        city: null,
        browser: null,
        operatingSystem: null,
        deviceType: null,
      },
    });
  });

  it("returns 404 for invalid slugs without lookup or analytics", async () => {
    const d = deps();
    const res = await handleQrRedirect(request({ "user-agent": IPHONE }), "bad-slug!", d);
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(d.findQrCodeBySlug).not.toHaveBeenCalled();
    expect(tasks).toHaveLength(0);
  });

  it("returns 404 for missing QR codes without analytics", async () => {
    const res = await handleQrRedirect(
      request({ "user-agent": IPHONE }),
      SLUG,
      deps({ findQrCodeBySlug: async () => null }),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
    expect(tasks).toHaveLength(0);
  });

  it("returns 410 for inactive QR codes without redirecting or analytics", async () => {
    const res = await handleQrRedirect(
      request({ "user-agent": IPHONE }),
      SLUG,
      deps({ findQrCodeBySlug: async () => ({ ...ACTIVE, isActive: false }) }),
    );
    expect(res.status).toBe(410);
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(tasks).toHaveLength(0);
  });

  it("refuses to redirect to an unsafe stored destination", async () => {
    const res = await handleQrRedirect(
      request({ "user-agent": IPHONE }),
      SLUG,
      deps({
        findQrCodeBySlug: async () => ({
          ...ACTIVE,
          destinationUrl: "https://qr.yourcodingbro.com/r/a8K2mP7xQs",
        }),
      }),
    );
    expect(res.status).toBe(404);
    expect(tasks).toHaveLength(0);
  });

  it("returns 503 when the lookup fails", async () => {
    const res = await handleQrRedirect(
      request({ "user-agent": IPHONE }),
      SLUG,
      deps({
        findQrCodeBySlug: async () => {
          throw new Error("db down");
        },
      }),
    );
    expect(res.status).toBe(503);
  });

  it("does not block the redirect when the analytics write fails, and logs safely", async () => {
    const res = await handleQrRedirect(
      request({ "user-agent": IPHONE, "x-real-ip": "203.0.113.7" }),
      SLUG,
      deps({
        recordScan: async () => {
          throw new Error("Scan recording failed (500)");
        },
      }),
    );
    expect(res.status).toBe(302);
    await expect(runScheduled()).resolves.toBeUndefined();
    expect(logs.join("\n")).toContain("analytics write failed");
    expect(logs.join("\n")).not.toMatch(/203\.0\.113\.7|qr_visitor=|[a-f0-9]{64}/);
  });

  it("skips analytics (but redirects) when the hash secret is missing", async () => {
    const res = await handleQrRedirect(
      request({ "user-agent": IPHONE }),
      SLUG,
      deps({ analyticsSecret: null }),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(tasks).toHaveLength(0);
  });

  it("follows destination changes without changing the slug", async () => {
    let destination = "https://yourcodingbro.com/contact";
    const d = deps({ findQrCodeBySlug: async () => ({ ...ACTIVE, destinationUrl: destination }) });
    const first = await handleQrRedirect(request({ "user-agent": IPHONE }), SLUG, d);
    destination = "https://yourcodingbro.com/offer";
    const second = await handleQrRedirect(request({ "user-agent": IPHONE }), SLUG, d);
    expect(first.headers.get("location")).toBe("https://yourcodingbro.com/contact");
    expect(second.headers.get("location")).toBe("https://yourcodingbro.com/offer");
  });

  it("applies each code's UTM parameters, keeping query and fragment, so placements stay distinguishable", async () => {
    const base = "https://pelda.hu/tavasz?ref=print#ajanlat";
    const utm = { utm_source: "qr", utm_medium: "print", utm_campaign: "tavaszi-akcio" };
    const flyer = await handleQrRedirect(
      request({ "user-agent": IPHONE }),
      SLUG,
      deps({
        findQrCodeBySlug: async () => ({
          ...ACTIVE,
          destinationUrl: base,
          utm: { ...utm, utm_content: "flyer" },
        }),
      }),
    );
    const storefront = await handleQrRedirect(
      request({ "user-agent": IPHONE }),
      "StoreFrnt1",
      deps({
        findQrCodeBySlug: async () => ({
          ...ACTIVE,
          id: "22222222-2222-4222-8222-222222222222",
          destinationUrl: base,
          utm: { ...utm, utm_content: "storefront-budapest" },
        }),
      }),
    );
    expect(flyer.status).toBe(302);
    expect(flyer.headers.get("location")).toBe(
      "https://pelda.hu/tavasz?ref=print&utm_source=qr&utm_medium=print&utm_campaign=tavaszi-akcio&utm_content=flyer#ajanlat",
    );
    expect(storefront.headers.get("location")).toBe(
      "https://pelda.hu/tavasz?ref=print&utm_source=qr&utm_medium=print&utm_campaign=tavaszi-akcio&utm_content=storefront-budapest#ajanlat",
    );
    await runScheduled();
    // Scans are recorded per code.
    expect(recorded.map((r) => r.qrCodeId)).toEqual([
      ACTIVE.id,
      "22222222-2222-4222-8222-222222222222",
    ]);
  });

  it("redirects exactly as before when no UTM is configured", async () => {
    const res = await handleQrRedirect(
      request({ "user-agent": IPHONE }),
      SLUG,
      deps({
        findQrCodeBySlug: async () => ({
          ...ACTIVE,
          destinationUrl: "https://pelda.hu/a?b=1#c",
          utm: { utm_source: null, utm_medium: null },
        }),
      }),
    );
    expect(res.headers.get("location")).toBe("https://pelda.hu/a?b=1#c");
  });
});
