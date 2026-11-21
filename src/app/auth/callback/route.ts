import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/supabase/server";

// OAuth (Google) return URL: exchanges the PKCE authorization code for a
// Supabase session cookie. The code verifier was set by the browser client.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");

  // Provider-side failures (e.g. user cancelled) arrive as ?error=...; never echo them.
  if (code && !searchParams.has("error")) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/dashboard", request.url));
    console.error(
      `[auth/callback] code exchange failed (${error.code ?? error.status ?? "unknown"})`,
    );
  }

  return NextResponse.redirect(new URL("/login?error=oauth", request.url));
}
