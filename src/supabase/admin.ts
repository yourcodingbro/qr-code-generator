import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/config/env";
import { getServerEnv } from "@/config/server-env";
import type { Database } from "@/types/database";

let adminClient: SupabaseClient<Database> | undefined;

/**
 * Privileged client using the Supabase Secret key: it bypasses RLS.
 * Only for trusted server operations that cannot use the user's session,
 * i.e. resolving public QR redirects and recording scan events.
 * User-owned dashboard data must go through createSupabaseServerClient() + RLS.
 */
export function getSupabaseAdminClient(): SupabaseClient<Database> {
  if (!adminClient) {
    const { NEXT_PUBLIC_SUPABASE_URL } = getPublicEnv();
    const { SUPABASE_SECRET_KEY } = getServerEnv();
    adminClient = createClient<Database>(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return adminClient;
}
