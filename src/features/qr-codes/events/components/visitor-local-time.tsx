"use client";

import { useSyncExternalStore } from "react";

import { messages } from "@/config/messages";
import { formatEventRange, formatTimeZone } from "@/features/qr-codes/events/format";
import { timeZoneOffsetMs } from "@/features/qr-codes/events/time-zone";

const subscribe = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The event time in the visitor's own time zone, shown only when it differs from the
 * event's (e.g. a Budapest event viewed in New York). Rendered on the client only, so
 * the server markup never depends on the visitor's clock.
 */
export function VisitorLocalTime({
  startsAt,
  endsAt,
  timeZone,
}: {
  startsAt: string;
  endsAt: string;
  timeZone: string;
}) {
  const visitorZone = useSyncExternalStore(subscribe, browserTimeZone, () => null);
  if (!visitorZone) return null;
  const at = new Date(startsAt);
  if (timeZoneOffsetMs(at, visitorZone) === timeZoneOffsetMs(at, timeZone)) return null;
  return (
    <p className="text-sm text-fg-3" data-testid="visitor-local-time">
      {messages.event.localTime(
        formatEventRange(startsAt, endsAt, visitorZone),
        formatTimeZone(visitorZone, startsAt),
      )}
    </p>
  );
}
