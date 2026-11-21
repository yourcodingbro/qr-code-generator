import { messages } from "@/config/messages";
import type { VisitorEvent } from "@/features/analytics/types";
import { formatCountry, formatDateTime } from "@/lib/format";

import { deviceLabel } from "./visitors-table";

function locationOf(e: VisitorEvent): string {
  const parts = [e.city, e.region, formatCountry(e.countryCode)].filter(Boolean);
  return parts.length ? parts.join(", ") : messages.analytics.unknown;
}

export function VisitorHistory({ events }: { events: VisitorEvent[] }) {
  const t = messages.analytics;
  if (events.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{t.noVisitors}</p>;
  }
  return (
    <ol className="divide-y rounded-lg border" aria-label={t.historyTitle}>
      {events.map((e, i) => (
        <li key={`${e.scannedAt}-${i}`} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-2">
          <time dateTime={e.scannedAt} className="font-medium">
            {formatDateTime(e.scannedAt)}
          </time>
          <span className="text-muted-foreground sm:text-right">{locationOf(e)}</span>
          <span className="text-muted-foreground sm:col-span-2">
            {[
              e.browser ?? t.unknown,
              e.operatingSystem ?? t.unknown,
              deviceLabel(e.deviceType),
            ].join(" · ")}
          </span>
        </li>
      ))}
    </ol>
  );
}
