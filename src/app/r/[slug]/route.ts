import { after, type NextRequest } from "next/server";

import { getPublicEnv } from "@/config/env";
import { getAnalyticsSecret } from "@/config/server-env";
import { recordScan } from "@/lib/analytics/record-scan";
import { handleQrRedirect } from "@/lib/redirect/handle-qr-redirect";
import { getSupabaseAdminClient } from "@/supabase/admin";

// Public, unauthenticated redirect: /r/[slug] -> current destination (HTTP 302).
export async function GET(request: NextRequest, ctx: RouteContext<"/r/[slug]">) {
  const { slug } = await ctx.params;

  return handleQrRedirect(request, slug, {
    findQrCodeBySlug: async (value) => {
      const { data, error } = await getSupabaseAdminClient()
        .from("qr_codes")
        .select(
          "id, destination_url, is_active, utm_source, utm_medium, utm_campaign, utm_content, utm_term",
        )
        .eq("slug", value)
        // Reserved for Dynamic URL codes: Event and Feedback codes open /events/… and
        // /feedback/… directly, so their slugs are unknown here.
        .eq("type", "url")
        .maybeSingle();
      if (error) throw new Error(`lookup failed (${error.code})`);
      return data
        ? {
            id: data.id,
            destinationUrl: data.destination_url ?? "",
            isActive: data.is_active,
            utm: {
              utm_source: data.utm_source,
              utm_medium: data.utm_medium,
              utm_campaign: data.utm_campaign,
              utm_content: data.utm_content,
              utm_term: data.utm_term,
            },
          }
        : null;
    },
    recordScan: (record) => recordScan(getSupabaseAdminClient(), record),
    schedule: (task) => after(task),
    analyticsSecret: getAnalyticsSecret(),
    qrBaseUrl: getPublicEnv().NEXT_PUBLIC_QR_BASE_URL,
    isProduction: process.env.NODE_ENV === "production",
  });
}
