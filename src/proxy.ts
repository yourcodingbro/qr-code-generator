import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

import { getPublicEnv } from "@/config/env";
import { getAnalyticsSecret } from "@/config/server-env";
import { recordScan } from "@/lib/analytics/record-scan";
import { trackPublicPageScan } from "@/lib/analytics/track-page-scan";
import { getSupabaseAdminClient } from "@/supabase/admin";
import { isPathWithin } from "@/lib/utils";
import type { Database } from "@/types/database";

const PROTECTED_PREFIXES = ["/dashboard", "/settings"];
const AUTH_PAGES = ["/login", "/register"];

/**
 * Refreshes the Supabase session cookie and performs optimistic redirects.
 * Authorization is still enforced server-side (DAL + RLS) on every data access.
 * Also records scans of the public Event and Feedback pages (their codes encode the page).
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  let response = NextResponse.next({ request });
  const env = getPublicEnv();

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;

  if (!isSignedIn && PROTECTED_PREFIXES.some((p) => isPathWithin(pathname, p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname);
    return redirectWithCookies(url, response);
  }

  if (isSignedIn && AUTH_PAGES.some((p) => isPathWithin(pathname, p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectWithCookies(url, response);
  }

  await trackPublicPageScan(request, response, {
    findPage: async (type, slug) => {
      const { data, error } = await getSupabaseAdminClient()
        .from("qr_codes")
        .select("id, is_active")
        .eq("slug", slug)
        .eq("type", type)
        .maybeSingle();
      if (error) throw new Error(`lookup failed (${error.code})`);
      return data && { id: data.id, isActive: data.is_active };
    },
    recordScan: (record) => recordScan(getSupabaseAdminClient(), record),
    schedule: (task) => event.waitUntil(task()),
    analyticsSecret: getAnalyticsSecret(),
    isProduction: process.env.NODE_ENV === "production",
  });
  return response;
}

function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  // Skip the public QR redirect, Next.js internals and static files.
  matcher: [
    "/((?!r/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
