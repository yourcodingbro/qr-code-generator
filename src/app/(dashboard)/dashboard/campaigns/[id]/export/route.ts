import { getCurrentUser } from "@/features/auth/queries";
import { renderCampaignReport } from "@/features/campaigns/report/campaign-report-pdf";
import { getCampaignReport } from "@/features/campaigns/report/report-data";
import { reportFileName } from "@/features/campaigns/report/report-model";

/**
 * GET /dashboard/campaigns/[id]/export -> the campaign report as an A4 PDF.
 * Ownership: the campaign is read through the user's RLS-protected client, so
 * another account's campaign is a 404, exactly like the campaign page.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/dashboard/campaigns/[id]/export">,
) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401, headers: { "Cache-Control": "no-store" } });

  const { id } = await ctx.params;
  const now = new Date();
  const report = await getCampaignReport(id, now);
  if (!report) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

  try {
    const pdf = await renderCampaignReport(report);
    const fileName = reportFileName(report.campaignName, now);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error(
      `[campaigns] report render failed: ${error instanceof Error ? error.message : "unknown"}`,
    );
    return new Response(null, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
