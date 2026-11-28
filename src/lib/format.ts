export const APP_TIME_ZONE = "Europe/Budapest";
const LOCALE = "hu-HU";

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: APP_TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

// Calendar dates ("YYYY-MM-DD") from PostgreSQL are already Budapest dates,
// so format them in UTC to avoid shifting the day.
const dayFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});

let regionNames: Intl.DisplayNames | null = null;

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "long",
  day: "numeric",
});

/** Localized calendar date in the app time zone, e.g. "2026. november 28.". */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

/** YYYY-MM-DD in the app time zone (for file names). */
export function isoDateInAppTimeZone(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE }).format(date);
}

export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

export function formatDayLabel(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}

const relativeTimeFormat = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400],
  ["month", 30 * 86_400],
  ["week", 7 * 86_400],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

/** Localized relative time, e.g. "5 perccel ezelőtt"; under a minute is "most". */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const seconds = (new Date(iso).getTime() - now.getTime()) / 1000;
  for (const [unit, size] of RELATIVE_UNITS) {
    // Truncate toward zero so 59 minutes stays "59 perccel", never "1 órával".
    const value = Math.trunc(seconds / size);
    if (value !== 0) return relativeTimeFormat.format(value, unit);
  }
  return relativeTimeFormat.format(0, "second");
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(LOCALE).format(value);
}

export function formatCountry(code: string | null): string | null {
  if (!code) return null;
  try {
    regionNames ??= new Intl.DisplayNames([LOCALE], { type: "region" });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}
