import "server-only";

import { z } from "zod";

import { formatEnvIssues } from "./env";

// Privileged secrets. The "server-only" import makes the build fail if a
// Client Component ever imports this module. Never log or return these values.

const serverEnvSchema = z.object({
  SUPABASE_SECRET_KEY: z
    .string()
    .startsWith("sb_secret_", "must be a Supabase secret key (sb_secret_...)"),
});

const analyticsSecretSchema = z
  .string()
  .min(32, "ANALYTICS_HASH_SECRET must be at least 32 characters");

export function getServerEnv() {
  const parsed = serverEnvSchema.safeParse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });
  if (!parsed.success) {
    throw new Error(`Invalid server environment configuration: ${formatEnvIssues(parsed.error)}`);
  }
  return parsed.data;
}

/**
 * Returns the analytics HMAC secret, or null when it is missing/invalid.
 * Callers must then skip analytics entirely (fail safe: redirects keep working,
 * nothing is hashed with a weak or default key).
 */
export function getAnalyticsSecret(): string | null {
  const parsed = analyticsSecretSchema.safeParse(process.env.ANALYTICS_HASH_SECRET);
  return parsed.success ? parsed.data : null;
}
