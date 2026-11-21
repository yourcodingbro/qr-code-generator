import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { createSupabaseServerClient } from "@/supabase/server";

export type CurrentUser = { id: string; email: string | null };

/** Validates the session server-side (never trusts client auth state). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // getClaims() checks token expiry with Date.now(). Runtime prefetches can read
  // cookies but must not read the clock, so stop prerendering here and run the
  // user lookup only for a real request.
  await connection();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || !sub) return null;
  const email = typeof data.claims.email === "string" ? data.claims.email : null;
  return { id: sub, email };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
