import type { Options } from "qr-code-styling";
import { z } from "zod";

// Only values qr-code-styling 1.9.x actually renders. Eye frames natively draw
// "square" | "dot" | "extra-rounded"; eye centres natively draw "square" | "dot".
// Any other dot type is rendered module-by-module with that dot shape.
// Every dot x frame x inner combination below was decoded with ZXing at 280px and
// 1024px for margins 4-10%. "dots" as the eye centre (3x3 circles) is excluded:
// it rendered but was unreadable in all 42 combinations tested.
export const DOT_STYLES = [
  "square",
  "dots",
  "rounded",
  "extra-rounded",
  "classy",
  "classy-rounded",
] as const;
export const EYE_FRAME_STYLES = [
  "square",
  "dot",
  "dots",
  "rounded",
  "extra-rounded",
  "classy",
  "classy-rounded",
] as const;
export const EYE_INNER_STYLES = [
  "square",
  "dot",
  "rounded",
  "extra-rounded",
  "classy",
  "classy-rounded",
] as const;
/** Quiet-zone margin as a percentage of the image size (decode-verified range). */
export const QR_MARGIN_MIN = 4;
export const QR_MARGIN_MAX = 10;
/** Square output resolutions for PNG export (and the SVG width/height). */
export const QR_RESOLUTIONS = [256, 512, 1024, 2048] as const;

export type DotStyle = (typeof DOT_STYLES)[number];
export type EyeFrameStyle = (typeof EYE_FRAME_STYLES)[number];
export type EyeInnerStyle = (typeof EYE_INNER_STYLES)[number];

/** WCAG-style contrast minimum; scanners need a strong dark-on-light difference. */
export const MIN_QR_CONTRAST = 4.5;
/** Upload limit for the original logo file. */
export const MAX_LOGO_BYTES = 1024 * 1024;
export const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
/** Logos are downscaled before saving; this bounds the stored data URL. */
export const LOGO_MAX_DIMENSION = 256;
export const MAX_LOGO_DATA_URL_LENGTH = 200_000;

const HEX = /^#[0-9a-f]{6}$/i;
const LOGO_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Many scanners cannot read inverted (light-on-dark) codes, so the foreground
 * must be darker than the background and have sufficient contrast.
 */
export function isReadableColorPair(foreground: string, background: string): boolean {
  if (!HEX.test(foreground) || !HEX.test(background)) return false;
  return (
    luminance(foreground) < luminance(background) &&
    contrastRatio(foreground, background) >= MIN_QR_CONTRAST
  );
}

/** Strict schema for the persisted style (qr_codes.style). Unknown keys are dropped. */
export const qrStyleSchema = z
  .object({
    foreground: z.string().regex(HEX),
    background: z.string().regex(HEX),
    dotStyle: z.enum(DOT_STYLES),
    eyeFrameStyle: z.enum(EYE_FRAME_STYLES),
    eyeInnerStyle: z.enum(EYE_INNER_STYLES),
    margin: z.number().int().min(QR_MARGIN_MIN).max(QR_MARGIN_MAX),
    size: z.union(QR_RESOLUTIONS.map((r) => z.literal(r))),
    logoDataUrl: z.string().max(MAX_LOGO_DATA_URL_LENGTH).regex(LOGO_DATA_URL).nullable(),
  })
  .refine((s) => isReadableColorPair(s.foreground, s.background), {
    path: ["foreground"],
    message: "low_contrast",
  });

export type QrStyle = z.infer<typeof qrStyleSchema>;

export const DEFAULT_QR_STYLE: QrStyle = {
  foreground: "#0b1120",
  background: "#ffffff",
  dotStyle: "square",
  eyeFrameStyle: "square",
  eyeInnerStyle: "square",
  margin: 4,
  size: 1024,
  logoDataUrl: null,
};

/**
 * Stored styles are untrusted JSON. Missing fields (older rows, NULL) take the
 * defaults; anything invalid falls back to the full default style.
 */
export function parseQrStyle(value: unknown): QrStyle {
  const merged =
    value && typeof value === "object" && !Array.isArray(value)
      ? { ...DEFAULT_QR_STYLE, ...value }
      : DEFAULT_QR_STYLE;
  const parsed = qrStyleSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_QR_STYLE;
}

/**
 * Library options for rendering at renderSize pixels (defaults to the saved
 * resolution). The margin is proportional, so a small preview and a 2048px
 * export have identical geometry.
 */
export function buildQrOptions(
  data: string,
  style: QrStyle,
  renderSize: number = style.size,
): Options {
  const hasLogo = Boolean(style.logoDataUrl);
  return {
    type: "svg",
    width: renderSize,
    height: renderSize,
    data,
    margin: Math.round((renderSize * style.margin) / 100),
    // Higher error correction compensates for the area covered by a logo.
    qrOptions: { errorCorrectionLevel: hasLogo ? "H" : "Q" },
    image: style.logoDataUrl ?? undefined,
    imageOptions: { hideBackgroundDots: true, imageSize: 0.3, margin: 4, crossOrigin: "anonymous" },
    dotsOptions: { color: style.foreground, type: style.dotStyle },
    cornersSquareOptions: { color: style.foreground, type: style.eyeFrameStyle },
    cornersDotOptions: { color: style.foreground, type: style.eyeInnerStyle },
    backgroundOptions: { color: style.background },
  };
}
