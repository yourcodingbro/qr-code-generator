import { customAlphabet } from "nanoid";

export const QR_SLUG_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const QR_SLUG_LENGTH = 10;
export const QR_SLUG_PATTERN = /^[A-Za-z0-9]{10}$/;

export const createQrSlug = customAlphabet(QR_SLUG_ALPHABET, QR_SLUG_LENGTH);

export function isValidQrSlug(value: unknown): value is string {
  return typeof value === "string" && QR_SLUG_PATTERN.test(value);
}

/** Permanent URL encoded into the QR image. Never the destination URL. */
export function buildRedirectUrl(slug: string, baseUrl: string): string {
  return new URL(`/r/${slug}`, baseUrl).toString();
}
