import { z } from "zod";

// Safe for browser code. Server secrets live in ./server-env.ts (server-only).
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .startsWith("sb_publishable_", "must be a Supabase publishable key (sb_publishable_...)"),
  NEXT_PUBLIC_QR_BASE_URL: z.url().default("https://qr.yourcodingbro.com"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/** Issue messages only; never echoes the offending values. */
export function formatEnvIssues(error: z.ZodError): string {
  return error.issues.map((i) => `${i.path.join(".") || "value"}: ${i.message}`).join("; ");
}

/**
 * Public variables must be referenced literally so Next.js can inline them
 * into the client bundle.
 */
export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_QR_BASE_URL: process.env.NEXT_PUBLIC_QR_BASE_URL || undefined,
  });
  if (!parsed.success) {
    throw new Error(`Invalid public environment configuration: ${formatEnvIssues(parsed.error)}`);
  }
  return parsed.data;
}
