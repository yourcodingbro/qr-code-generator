import { kebabCase } from "@/lib/utils";

import type { EventContent } from "./schema";

/**
 * Calendar actions for a public event page, all built from the same saved event.
 * Times are the stored UTC instants (DST is already resolved when the owner saves the
 * wall-clock time in the event's zone), so every calendar shows the same moment in the
 * viewer's own time zone.
 */

export type CalendarEvent = Pick<
  EventContent,
  "title" | "description" | "startsAt" | "endsAt" | "timeZone" | "venue" | "onlineUrl"
> & {
  /** Stable per QR code, so re-importing the .ics updates the same calendar entry. */
  uid: string;
  /** The public event page. */
  pageUrl: string;
  /** Last change of the event (DTSTAMP / LAST-MODIFIED). */
  updatedAt: string;
};

/** 2026-12-24T17:00:00.000Z -> 20261224T170000Z */
export function utcStamp(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** The venue, or the online link for online-only events. */
export function eventLocation(e: Pick<CalendarEvent, "venue" | "onlineUrl">): string | null {
  return e.venue ?? e.onlineUrl;
}

/** Description plus the online link and the event page, as plain text. */
export function eventDetails(
  e: Pick<CalendarEvent, "description" | "onlineUrl" | "pageUrl">,
): string {
  return [e.description, e.onlineUrl && `Online: ${e.onlineUrl}`, e.pageUrl]
    .filter(Boolean)
    .join("\n\n");
}

export function googleCalendarUrl(e: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${utcStamp(e.startsAt)}/${utcStamp(e.endsAt)}`,
    details: eventDetails(e),
    ctz: e.timeZone,
  });
  const location = eventLocation(e);
  if (location) params.set("location", location);
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Outlook on the web (personal and work accounts both accept the deeplink). */
export function outlookWebUrl(e: CalendarEvent): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: e.title,
    startdt: new Date(e.startsAt).toISOString(),
    enddt: new Date(e.endsAt).toISOString(),
    body: eventDetails(e),
  });
  const location = eventLocation(e);
  if (location) params.set("location", location);
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params}`;
}

/** RFC 5545 TEXT escaping. */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Folds a content line at 75 octets without splitting a UTF-8 character (RFC 5545 3.1). */
function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    // Continuation lines start with a space, which counts toward their 75 octets.
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

/** An .ics file (Apple Calendar, desktop Outlook and others) with one event. */
export function buildIcs(e: CalendarEvent): string {
  const location = eventLocation(e);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Your Coding Bro//QR esemeny//HU",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.uid}`,
    `DTSTAMP:${utcStamp(e.updatedAt)}`,
    `LAST-MODIFIED:${utcStamp(e.updatedAt)}`,
    `DTSTART:${utcStamp(e.startsAt)}`,
    `DTEND:${utcStamp(e.endsAt)}`,
    `SUMMARY:${escapeText(e.title)}`,
    `DESCRIPTION:${escapeText(eventDetails(e))}`,
    ...(location ? [`LOCATION:${escapeText(location)}`] : []),
    `URL:${e.pageUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

/** "karacsonyi-vasar.ics" (accent-free; falls back to "esemeny.ics"). */
export function icsFileName(title: string): string {
  return `${kebabCase(title, 60) || "esemeny"}.ics`;
}
