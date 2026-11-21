import { randomUUID } from "node:crypto";

import { createCookieIdentity, deriveVisitorHash } from "./visitor-hash";

export const VISITOR_COOKIE_NAME = "qr_visitor";
export const VISITOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
const COOKIE_IDENTITY_PATTERN = /^[a-f0-9]{64}$/;

export type VisitorIdentity = {
  visitorHash: string;
  /** Set when the response must (re)issue the qr_visitor cookie. */
  cookieToSet: string | null;
};

export function isValidCookieIdentity(value: string | undefined | null): value is string {
  return typeof value === "string" && COOKIE_IDENTITY_PATTERN.test(value);
}

/**
 * Identifies an anonymous human visitor. Only call for non-bot requests.
 * Identification is probabilistic: cleared cookies, other browsers or private
 * sessions look like new visitors; shared profiles look like one visitor.
 */
export function identifyVisitor(input: {
  secret: string;
  cookieValue: string | undefined | null;
  ip: string | undefined | null;
  userAgent: string;
}): VisitorIdentity {
  if (isValidCookieIdentity(input.cookieValue)) {
    return {
      visitorHash: deriveVisitorHash(input.secret, input.cookieValue),
      cookieToSet: null,
    };
  }

  // Without an IP (e.g. local development) a random input avoids collapsing
  // every cookieless visitor into one identity.
  const ipInput = input.ip || `no-ip:${randomUUID()}`;
  const cookieIdentity = createCookieIdentity(input.secret, ipInput, input.userAgent);
  return {
    visitorHash: deriveVisitorHash(input.secret, cookieIdentity),
    cookieToSet: cookieIdentity,
  };
}

export function visitorCookieOptions(isProduction: boolean) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS,
  };
}
