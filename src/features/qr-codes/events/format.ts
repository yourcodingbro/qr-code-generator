/** "2026. december 24., csütörtök 18:00–20:30" in the given time zone (Hungarian). */
export function formatEventRange(startsAt: string, endsAt: string, timeZone: string): string {
  const format = new Intl.DateTimeFormat("hu-HU", {
    timeZone,
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  return format.formatRange(new Date(startsAt), new Date(endsAt));
}

/** "Europe/Budapest (GMT+01:00)" with the offset valid at that instant (DST aware). */
export function formatTimeZone(timeZone: string, at: string): string {
  const offset = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(new Date(at))
    .find((p) => p.type === "timeZoneName")?.value;
  return `${timeZone.replace(/_/g, " ")}${offset ? ` (${offset})` : ""}`;
}
