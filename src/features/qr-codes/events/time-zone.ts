/**
 * Wall-clock time in an IANA time zone <-> UTC instants, with Intl only (no tz library).
 * Event times are stored as UTC instants plus the event's time zone; the editor shows and
 * accepts the wall-clock time in that zone, so daylight-saving changes are handled here.
 */

export const DEFAULT_EVENT_TIME_ZONE = "Europe/Budapest";

/** "YYYY-MM-DDTHH:mm" (the value of <input type="datetime-local">). */
export const LOCAL_DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
    return true;
  } catch {
    return false;
  }
}

/** All IANA zones the runtime knows, for the editor's picker. */
export function supportedTimeZones(): string[] {
  const zones = Intl.supportedValuesOf?.("timeZone") ?? [];
  return zones.includes(DEFAULT_EVENT_TIME_ZONE) ? zones : [DEFAULT_EVENT_TIME_ZONE, ...zones];
}

function wallClockParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** The zone's UTC offset at that instant, in milliseconds (e.g. +1h in Budapest in winter). */
export function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const p = wallClockParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * The instant of a wall-clock time in `timeZone`. A time skipped by a DST jump resolves to
 * the instant one offset later (as calendar apps do); a repeated time to its first occurrence.
 */
export function zonedLocalToUtc(local: string, timeZone: string): Date {
  const m = LOCAL_DATE_TIME_PATTERN.exec(local);
  if (!m) throw new RangeError(`invalid local date-time: ${local}`);
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // Around a DST change the zone has two offsets: the one a day before and a day after.
  const DAY = 86_400_000;
  const before = timeZoneOffsetMs(new Date(guess - DAY), timeZone);
  const after = timeZoneOffsetMs(new Date(guess + DAY), timeZone);
  const matching = [guess - before, guess - after].filter(
    (t) => utcToZonedLocal(new Date(t), timeZone) === local,
  );
  // Repeated hour: the first occurrence. Skipped hour: shifted by the jump (offset before).
  return new Date(matching.length > 0 ? Math.min(...matching) : guess - before);
}

/** "YYYY-MM-DDTHH:mm" wall-clock time of an instant in `timeZone` (for the editor). */
export function utcToZonedLocal(instant: Date | string, timeZone: string): string {
  const p = wallClockParts(new Date(instant), timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}
