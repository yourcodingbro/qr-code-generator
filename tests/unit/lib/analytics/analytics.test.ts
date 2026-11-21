import { describe, expect, it } from "vitest";

import { toChartData } from "@/lib/analytics/chart-series";
import {
  identifyVisitor,
  isValidCookieIdentity,
  visitorCookieOptions,
} from "@/lib/analytics/identify-visitor";
import { isBotRequest, parseUserAgent } from "@/lib/analytics/parse-user-agent";
import { createCookieIdentity, deriveVisitorHash } from "@/lib/analytics/visitor-hash";

const SECRET = "test-secret-test-secret-test-secret-1234";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const CHROME_WIN =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

describe("visitor hashing", () => {
  it("is stable for the same input and secret", () => {
    const id = createCookieIdentity(SECRET, "203.0.113.7", IPHONE);
    expect(id).toMatch(/^[a-f0-9]{64}$/);
    expect(createCookieIdentity(SECRET, "203.0.113.7", IPHONE)).toBe(id);
    expect(deriveVisitorHash(SECRET, id)).toBe(deriveVisitorHash(SECRET, id));
  });

  it("changes with secret, IP or User-Agent and never equals its input", () => {
    const id = createCookieIdentity(SECRET, "203.0.113.7", IPHONE);
    expect(createCookieIdentity(`${SECRET}x`, "203.0.113.7", IPHONE)).not.toBe(id);
    expect(createCookieIdentity(SECRET, "203.0.113.8", IPHONE)).not.toBe(id);
    expect(createCookieIdentity(SECRET, "203.0.113.7", CHROME_WIN)).not.toBe(id);
    expect(deriveVisitorHash(SECRET, id)).not.toBe(id);
    expect(id).not.toContain("203.0.113.7");
  });
});

describe("identifyVisitor", () => {
  it("recognizes a valid cookie without re-issuing it", () => {
    const cookie = createCookieIdentity(SECRET, "198.51.100.1", IPHONE);
    const result = identifyVisitor({
      secret: SECRET,
      cookieValue: cookie,
      ip: "10.0.0.1",
      userAgent: CHROME_WIN,
    });
    expect(result).toEqual({ visitorHash: deriveVisitorHash(SECRET, cookie), cookieToSet: null });
  });

  it("falls back to an HMAC of IP + User-Agent and issues the cookie", () => {
    const a = identifyVisitor({
      secret: SECRET,
      cookieValue: undefined,
      ip: "203.0.113.7",
      userAgent: IPHONE,
    });
    const b = identifyVisitor({
      secret: SECRET,
      cookieValue: undefined,
      ip: "203.0.113.7",
      userAgent: IPHONE,
    });
    expect(a.cookieToSet).toBe(createCookieIdentity(SECRET, "203.0.113.7", IPHONE));
    expect(a).toEqual(b);
    // The cookie issued now maps to the same visitor on the next request.
    const next = identifyVisitor({
      secret: SECRET,
      cookieValue: a.cookieToSet,
      ip: "1.1.1.1",
      userAgent: IPHONE,
    });
    expect(next.visitorHash).toBe(a.visitorHash);
  });

  it("replaces malformed cookies", () => {
    const r = identifyVisitor({
      secret: SECRET,
      cookieValue: "garbage",
      ip: "203.0.113.7",
      userAgent: IPHONE,
    });
    expect(r.cookieToSet).toMatch(/^[a-f0-9]{64}$/);
    expect(isValidCookieIdentity("garbage")).toBe(false);
  });

  it("does not collapse cookieless visitors without an IP into one identity", () => {
    const a = identifyVisitor({
      secret: SECRET,
      cookieValue: null,
      ip: undefined,
      userAgent: IPHONE,
    });
    const b = identifyVisitor({
      secret: SECRET,
      cookieValue: null,
      ip: undefined,
      userAgent: IPHONE,
    });
    expect(a.visitorHash).not.toBe(b.visitorHash);
  });

  it("uses the required cookie attributes", () => {
    expect(visitorCookieOptions(true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 31_536_000,
    });
    expect(visitorCookieOptions(false).secure).toBe(false);
  });
});

describe("user agent", () => {
  it("detects known bots and treats a missing User-Agent as a bot", () => {
    expect(isBotRequest(GOOGLEBOT)).toBe(true);
    expect(isBotRequest("curl/8.4.0")).toBe(true);
    expect(isBotRequest("")).toBe(true);
    expect(isBotRequest(null)).toBe(true);
    expect(isBotRequest(IPHONE)).toBe(false);
    expect(isBotRequest(CHROME_WIN)).toBe(false);
  });

  it("parses browser, OS and device type", () => {
    expect(parseUserAgent(IPHONE)).toEqual({
      browser: "Safari",
      operatingSystem: "iOS",
      deviceType: "mobile",
    });
    expect(parseUserAgent(CHROME_WIN)).toEqual({
      browser: "Chrome",
      operatingSystem: "Windows",
      deviceType: "desktop",
    });
    expect(parseUserAgent(undefined)).toEqual({
      browser: null,
      operatingSystem: null,
      deviceType: null,
    });
  });
});

describe("chart data", () => {
  it("adds Hungarian day labels without shifting the date", () => {
    const data = toChartData([{ day: "2026-03-29", value: 3 }]);
    expect(data[0].day).toBe("2026-03-29");
    expect(data[0].label).toMatch(/29/);
    expect(data[0].value).toBe(3);
  });
});
