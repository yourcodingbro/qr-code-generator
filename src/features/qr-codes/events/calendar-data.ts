import { publicQrPagePath } from "@/lib/qr/public-page";

import type { CalendarEvent } from "./calendar";
import type { EventContent } from "./schema";

/** Calendar data of a saved event; the page and the .ics route build it the same way. */
export function eventCalendarData(
  page: { id: string; updatedAt: string; content: EventContent },
  slug: string,
  baseUrl: string,
): CalendarEvent {
  const base = new URL(baseUrl);
  return {
    ...page.content,
    uid: `${page.id}@${base.host}`,
    pageUrl: new URL(publicQrPagePath("event", slug), base).toString(),
    updatedAt: page.updatedAt,
  };
}
