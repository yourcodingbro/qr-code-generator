import { describe, expect, it } from "vitest";

import {
  buildRedirectUrl,
  createQrSlug,
  isValidQrSlug,
  QR_SLUG_PATTERN,
} from "@/lib/qr/create-slug";
import { validateDestinationUrl } from "@/features/qr-codes/dynamic-url/lib/destination-url";
import {
  buildQrOptions,
  DEFAULT_QR_STYLE,
  isReadableColorPair,
  parseQrStyle,
  qrStyleSchema,
} from "@/lib/qr/qr-style";

const BASE = "https://qr.yourcodingbro.com";

describe("createQrSlug", () => {
  it("produces 10-character alphanumeric, case-sensitive slugs", () => {
    const slugs = Array.from({ length: 2000 }, () => createQrSlug());
    for (const slug of slugs) expect(slug).toMatch(QR_SLUG_PATTERN);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.some((s) => /[a-z]/.test(s)) && slugs.some((s) => /[A-Z]/.test(s))).toBe(true);
  });

  it("validates slugs strictly", () => {
    expect(isValidQrSlug("a8K2mP7xQs")).toBe(true);
    for (const bad of ["a8K2mP7xQ", "a8K2mP7xQs1", "a8K2mP7x-s", "a8K2mP7xQ ", "", null, 123]) {
      expect(isValidQrSlug(bad)).toBe(false);
    }
  });

  it("builds the permanent redirect URL", () => {
    expect(buildRedirectUrl("a8K2mP7xQs", BASE)).toBe("https://qr.yourcodingbro.com/r/a8K2mP7xQs");
  });
});

describe("validateDestinationUrl", () => {
  it.each([
    "https://yourcodingbro.com/contact",
    "http://example.com",
    "https://example.com/a?b=c#d",
  ])("accepts %s", (url) => {
    expect(validateDestinationUrl(url, BASE)).toEqual({ ok: true, url: new URL(url).toString() });
  });

  it.each([
    ["javascript:alert(1)", "protocol"],
    ["data:text/html,hi", "protocol"],
    ["file:///etc/passwd", "protocol"],
    ["ftp://example.com", "protocol"],
    ["not a url", "invalid"],
    ["", "empty"],
    ["https://user:pass@example.com", "credentials"],
    [`https://example.com/${"a".repeat(2100)}`, "too_long"],
  ])("rejects %s (%s)", (url, error) => {
    expect(validateDestinationUrl(url, BASE)).toEqual({ ok: false, error });
  });

  it.each([
    "https://qr.yourcodingbro.com",
    "https://qr.yourcodingbro.com/r/a8K2mP7xQs",
    "http://QR.YourCodingBro.com./anything",
    "https://qr.yourcodingbro.com/dashboard",
  ])("blocks redirect loops to the QR host: %s", (url) => {
    expect(validateDestinationUrl(url, BASE)).toEqual({ ok: false, error: "redirect_loop" });
  });

  it("blocks /r/ URLs on a non-production configured base URL", () => {
    const local = "http://localhost:3000";
    expect(validateDestinationUrl("http://localhost:3000/r/a8K2mP7xQs", local).ok).toBe(false);
    expect(validateDestinationUrl("http://localhost:3000//r/x", local).ok).toBe(false);
    expect(validateDestinationUrl("http://localhost:3000/%72/x", local).ok).toBe(false);
    expect(validateDestinationUrl("http://localhost:3000/about", local).ok).toBe(true);
  });

  it("allows other yourcodingbro.com hosts", () => {
    expect(validateDestinationUrl("https://yourcodingbro.com/offer", BASE).ok).toBe(true);
  });
});

describe("QR styling", () => {
  it("accepts dark-on-light pairs with sufficient contrast only", () => {
    expect(isReadableColorPair("#000000", "#ffffff")).toBe(true);
    expect(isReadableColorPair("#0b1120", "#ffffff")).toBe(true);
    expect(isReadableColorPair("#ffffff", "#000000")).toBe(false); // inverted
    expect(isReadableColorPair("#aaaaaa", "#ffffff")).toBe(false); // low contrast
    expect(isReadableColorPair("red", "#ffffff")).toBe(false);
  });

  it("encodes only the redirect URL and raises error correction with a logo", () => {
    const url = "https://qr.yourcodingbro.com/r/a8K2mP7xQs";
    const plain = buildQrOptions(url, DEFAULT_QR_STYLE, 300);
    expect(plain.data).toBe(url);
    expect(plain.qrOptions?.errorCorrectionLevel).toBe("Q");
    const withLogo = buildQrOptions(
      url,
      { ...DEFAULT_QR_STYLE, logoDataUrl: "data:image/png;base64,AA" },
      300,
    );
    expect(withLogo.qrOptions?.errorCorrectionLevel).toBe("H");
  });
});

describe("persisted QR style", () => {
  const valid = {
    foreground: "#112233",
    background: "#ffffff",
    dotStyle: "classy-rounded",
    eyeFrameStyle: "extra-rounded",
    eyeInnerStyle: "dot",
    margin: 6,
    size: 2048,
    logoDataUrl: null,
  };

  it("accepts every combination and maps eye styles to the library options", () => {
    const style = qrStyleSchema.parse(valid);
    const options = buildQrOptions("https://qr.yourcodingbro.com/r/a8K2mP7xQs", style, 300);
    expect(options.dotsOptions?.type).toBe("classy-rounded");
    expect(options.cornersSquareOptions?.type).toBe("extra-rounded");
    expect(options.cornersDotOptions?.type).toBe("dot");
  });

  it.each([
    ["unsupported dot style", { dotStyle: "hearts" }],
    ["unsupported eye style", { eyeInnerStyle: "star" }],
    ["unreadable dots eye centre", { eyeInnerStyle: "dots" }],
    ["margin below the readable range", { margin: 3 }],
    ["margin above the readable range", { margin: 11 }],
    ["fractional margin", { margin: 4.5 }],
    ["unsupported resolution", { size: 300 }],
    ["string resolution", { size: "1024" }],
    ["non-hex colour", { foreground: "red" }],
    ["inverted colours", { foreground: "#ffffff", background: "#000000" }],
    ["svg logo", { logoDataUrl: "data:image/svg+xml;base64,PHN2Zz4=" }],
    ["remote logo", { logoDataUrl: "https://example.com/logo.png" }],
    ["oversized logo", { logoDataUrl: `data:image/png;base64,${"A".repeat(200_001)}` }],
  ])("rejects %s", (_, patch) => {
    expect(qrStyleSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it("drops unknown keys from client JSON", () => {
    const parsed = qrStyleSchema.parse({ ...valid, evil: "<script>" });
    expect(parsed).not.toHaveProperty("evil");
  });

  it("falls back to the default style for old rows and invalid stored values", () => {
    expect(parseQrStyle(null)).toEqual(DEFAULT_QR_STYLE);
    expect(parseQrStyle({ dotStyle: "hearts" })).toEqual(DEFAULT_QR_STYLE);
    expect(parseQrStyle(valid)).toEqual(valid);
  });

  it("fills missing fields of older saved styles with the defaults", () => {
    const older: Record<string, unknown> = { ...valid };
    delete older.margin;
    delete older.size;
    expect(parseQrStyle(older)).toEqual({ ...valid, margin: 4, size: 1024 });
  });

  it("uses the saved resolution and a proportional margin for every render size", () => {
    const style = qrStyleSchema.parse(valid);
    const exported = buildQrOptions("x", style);
    expect([exported.width, exported.height, exported.margin]).toEqual([2048, 2048, 123]);
    const preview = buildQrOptions("x", style, 280);
    expect([preview.width, preview.margin]).toEqual([280, 17]);
  });
});
