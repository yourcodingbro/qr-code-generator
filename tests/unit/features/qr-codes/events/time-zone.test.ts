import { describe, expect, it } from "vitest";

import {
  isValidTimeZone,
  timeZoneOffsetMs,
  utcToZonedLocal,
  zonedLocalToUtc,
} from "@/features/qr-codes/events/time-zone";

const H = 3_600_000;

describe("event time zones", () => {
  it("uses the offset valid on the event's date (DST in Budapest)", () => {
    expect(zonedLocalToUtc("2026-12-24T18:00", "Europe/Budapest").toISOString()).toBe(
      "2026-12-24T17:00:00.000Z", // CET, UTC+1
    );
    expect(zonedLocalToUtc("2026-07-01T18:00", "Europe/Budapest").toISOString()).toBe(
      "2026-07-01T16:00:00.000Z", // CEST, UTC+2
    );
    expect(timeZoneOffsetMs(new Date("2026-07-01T12:00:00Z"), "Europe/Budapest")).toBe(2 * H);
  });

  it("handles the days the clocks change", () => {
    // 2026-03-29 02:00 -> 03:00 in Budapest: 02:30 does not exist.
    expect(zonedLocalToUtc("2026-03-29T01:30", "Europe/Budapest").toISOString()).toBe(
      "2026-03-29T00:30:00.000Z",
    );
    expect(zonedLocalToUtc("2026-03-29T03:30", "Europe/Budapest").toISOString()).toBe(
      "2026-03-29T01:30:00.000Z",
    );
    // 2026-10-25 03:00 -> 02:00: 02:30 happens twice; the first one is used.
    expect(zonedLocalToUtc("2026-10-25T02:30", "Europe/Budapest").toISOString()).toBe(
      "2026-10-25T00:30:00.000Z",
    );
  });

  it("round-trips wall-clock times in other zones", () => {
    for (const [tz, local] of [
      ["America/New_York", "2026-11-01T09:15"],
      ["Asia/Kolkata", "2026-12-31T23:45"],
      ["Australia/Sydney", "2026-04-05T10:00"],
      ["UTC", "2026-06-01T00:00"],
    ] as const) {
      expect(utcToZonedLocal(zonedLocalToUtc(local, tz), tz)).toBe(local);
    }
  });

  it("validates IANA names", () => {
    expect(isValidTimeZone("Europe/Budapest")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});
