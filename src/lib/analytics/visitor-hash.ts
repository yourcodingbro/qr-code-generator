import { createHmac } from "node:crypto";

// Domain separation: the same secret never produces the same output for
// the cookie identity and the stored database hash.
const COOKIE_IDENTITY_CONTEXT = "qr-visitor-cookie:v1";
const VISITOR_HASH_CONTEXT = "qr-visitor-hash:v1";

function hmacHex(secret: string, message: string): string {
  return createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

/** Pseudonymous initial identity for a browser without a cookie. */
export function createCookieIdentity(secret: string, ip: string, userAgent: string): string {
  return hmacHex(secret, `${COOKIE_IDENTITY_CONTEXT}\n${ip}\n${userAgent}`);
}

/** The value stored in qr_visitors.visitor_hash. Never store the raw cookie. */
export function deriveVisitorHash(secret: string, cookieIdentity: string): string {
  return hmacHex(secret, `${VISITOR_HASH_CONTEXT}\n${cookieIdentity}`);
}
