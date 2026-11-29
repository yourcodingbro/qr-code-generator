import { getPublicEnv } from "@/config/env";
import { buildIcs, icsFileName } from "@/features/qr-codes/events/calendar";
import { eventCalendarData } from "@/features/qr-codes/events/calendar-data";
import { getPublicQrPage } from "@/features/qr-codes/queries/public-page";

/** .ics of a public event (Apple Calendar, desktop Outlook), built from the saved event. */
export async function GET(_request: Request, ctx: RouteContext<"/events/[slug]/calendar.ics">) {
  const { slug } = await ctx.params;
  const page = await getPublicQrPage(slug, "event");
  if (page.status !== "ok" || page.type !== "event") {
    return new Response("Not found", {
      status: page.status === "inactive" ? 410 : 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const ics = buildIcs(eventCalendarData(page, slug, getPublicEnv().NEXT_PUBLIC_QR_BASE_URL));
  const fileName = icsFileName(page.content.title);
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      // Edits after printing must show up in the next download.
      "Cache-Control": "no-store",
    },
  });
}
