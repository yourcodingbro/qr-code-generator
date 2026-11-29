import { messages } from "@/config/messages";

import type { EventContent, EventFormInput } from "./schema";
import { DEFAULT_EVENT_TIME_ZONE, isValidTimeZone, zonedLocalToUtc } from "./time-zone";

function httpUrlOrNull(value: string | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  try {
    const url = new URL(v);
    return url.protocol === "https:" || url.protocol === "http:" ? v : null;
  } catch {
    return null;
  }
}

/**
 * Event page content for the editor's live preview, from the form values as typed (also
 * before saving and while invalid): empty or unfinished fields fall back to placeholders
 * instead of failing, so the preview always renders.
 */
export function previewEventContent(
  input: Partial<EventFormInput>,
  now = new Date(),
): EventContent {
  const timeZone =
    input.timeZone && isValidTimeZone(input.timeZone) ? input.timeZone : DEFAULT_EVENT_TIME_ZONE;
  const instant = (local: string | undefined) => {
    try {
      return local ? zonedLocalToUtc(local, timeZone) : null;
    } catch {
      return null;
    }
  };
  const start = instant(input.start) ?? now;
  const end = instant(input.end);
  return {
    title: input.title?.trim() || messages.event.title,
    description: input.description?.trim() || null,
    startsAt: start.toISOString(),
    endsAt: (end && end > start ? end : start).toISOString(),
    timeZone,
    venue: input.venue?.trim() || null,
    onlineUrl: httpUrlOrNull(input.onlineUrl),
    coverImagePath: input.coverImagePath ?? null,
  };
}
