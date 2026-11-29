import { describe, expect, it } from "vitest";

import {
  buildIcs,
  googleCalendarUrl,
  icsFileName,
  outlookWebUrl,
  type CalendarEvent,
} from "@/features/qr-codes/events/calendar";
import { eventFormSchema } from "@/features/qr-codes/events/schema";

// Saved through the editor: Budapest wall-clock times, one in winter, one in summer.
function saved(start: string, end: string, extra: Partial<CalendarEvent> = {}): CalendarEvent {
  const content = eventFormSchema.parse({
    title: "Karácsonyi vásár – Ősz utcai fűszerudvar",
    description: "Forralt bor, kürtőskalács; hozd a családot!\nKezdés pontosan.",
    start,
    end,
    timeZone: "Europe/Budapest",
    venue: "Budapest, Vörösmarty tér 1.",
    onlineUrl: "https://meet.example.com/vasar",
    coverImagePath: null,
  });
  return {
    ...content,
    uid: "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f@qr.yourcodingbro.com",
    pageUrl: "https://qr.yourcodingbro.com/events/AbCdEfGh12",
    updatedAt: "2026-11-29T10:00:00.000Z",
    ...extra,
  };
}

const winter = saved("2026-12-24T18:00", "2026-12-24T20:30"); // CET  = UTC+1
const summer = saved("2026-07-01T18:00", "2026-07-01T20:30"); // CEST = UTC+2

describe("Google Calendar", () => {
  it("prefills title, UTC times for the right DST offset, location, details and zone", () => {
    const url = new URL(googleCalendarUrl(winter));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("Karácsonyi vásár – Ősz utcai fűszerudvar");
    expect(url.searchParams.get("dates")).toBe("20261224T170000Z/20261224T193000Z");
    expect(url.searchParams.get("location")).toBe("Budapest, Vörösmarty tér 1.");
    expect(url.searchParams.get("ctz")).toBe("Europe/Budapest");
    expect(url.searchParams.get("details")).toContain("kürtőskalács");
    expect(url.searchParams.get("details")).toContain("Online: https://meet.example.com/vasar");
    expect(new URL(googleCalendarUrl(summer)).searchParams.get("dates")).toBe(
      "20260701T160000Z/20260701T183000Z",
    );
  });
});

describe("Outlook on the web", () => {
  it("prefills the compose deeplink with ISO UTC times", () => {
    const url = new URL(outlookWebUrl(summer));
    expect(url.origin + url.pathname).toBe("https://outlook.live.com/calendar/0/deeplink/compose");
    expect(url.searchParams.get("rru")).toBe("addevent");
    expect(url.searchParams.get("subject")).toBe("Karácsonyi vásár – Ősz utcai fűszerudvar");
    expect(url.searchParams.get("startdt")).toBe("2026-07-01T16:00:00.000Z");
    expect(url.searchParams.get("enddt")).toBe("2026-07-01T18:30:00.000Z");
    expect(url.searchParams.get("location")).toBe("Budapest, Vörösmarty tér 1.");
  });

  it("uses the online link as location for online-only events", () => {
    const online = saved("2026-12-24T18:00", "2026-12-24T19:00", { venue: null });
    expect(new URL(outlookWebUrl(online)).searchParams.get("location")).toBe(
      "https://meet.example.com/vasar",
    );
  });
});

describe(".ics (Apple Calendar, desktop Outlook)", () => {
  const ics = buildIcs(winter);
  const unfolded = ics.replace(/\r\n /g, "");

  it("is a valid single-event calendar with CRLF line endings", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.split("\r\n").every((l) => !l.includes("\n"))).toBe(true);
    expect(unfolded).toContain("UID:6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f@qr.yourcodingbro.com");
    expect(unfolded).toContain("DTSTART:20261224T170000Z");
    expect(unfolded).toContain("DTEND:20261224T193000Z");
    expect(unfolded).toContain("DTSTAMP:20261129T100000Z");
    expect(buildIcs(summer)).toContain("DTSTART:20260701T160000Z");
  });

  it("escapes text and keeps Hungarian accents intact", () => {
    expect(unfolded).toContain("SUMMARY:Karácsonyi vásár – Ősz utcai fűszerudvar");
    expect(unfolded).toContain("LOCATION:Budapest\\, Vörösmarty tér 1.");
    expect(unfolded).toContain(
      "DESCRIPTION:Forralt bor\\, kürtőskalács\\; hozd a családot!\\nKezdés pontosan.",
    );
  });

  it("folds long lines at 75 octets without splitting UTF-8 characters", () => {
    const encoder = new TextEncoder();
    for (const line of ics.split("\r\n")) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }
    // Every fold boundary decodes cleanly (no broken multi-byte sequences).
    expect(ics).not.toContain("�");
  });

  it("names the file from the title without accents", () => {
    expect(icsFileName("Karácsonyi vásár – Ősz utca")).toBe("karacsonyi-vasar-osz-utca.ics");
    expect(icsFileName("!!!")).toBe("esemeny.ics");
  });
});

describe("event editor validation", () => {
  it("rejects an end before the start and unknown time zones", () => {
    const base = {
      title: "X",
      description: "",
      start: "2026-12-24T18:00",
      end: "2026-12-24T17:00",
      timeZone: "Europe/Budapest",
      venue: "",
      onlineUrl: "",
      coverImagePath: null,
    };
    expect(eventFormSchema.safeParse(base).success).toBe(false);
    expect(
      eventFormSchema.safeParse({ ...base, end: "2026-12-24T19:00", timeZone: "Mars/Base" })
        .success,
    ).toBe(false);
    expect(
      eventFormSchema.safeParse({ ...base, end: "2026-12-24T19:00", onlineUrl: "javascript:x" })
        .success,
    ).toBe(false);
    expect(eventFormSchema.parse({ ...base, end: "2026-12-24T19:00" })).toMatchObject({
      description: null,
      venue: null,
      onlineUrl: null,
    });
  });
});
