import { Button } from "@yourcodingbro/components";
import { CalendarDays, Download, ExternalLink, MapPin, Video } from "lucide-react";
import Image from "next/image";

import { messages } from "@/config/messages";
import {
  googleCalendarUrl,
  outlookWebUrl,
  type CalendarEvent,
} from "@/features/qr-codes/events/calendar";
import { eventCoverUrl } from "@/features/qr-codes/events/cover";
import { formatEventRange, formatTimeZone } from "@/features/qr-codes/events/format";
import type { EventContent } from "@/features/qr-codes/events/schema";

import { VisitorLocalTime } from "./visitor-local-time";

/**
 * The public event page behind an Event QR code: what, when (in the event's time zone,
 * plus the visitor's own time when it differs), where, and calendar actions that all use
 * the same saved event.
 */
export function EventPage({
  event,
  calendar,
  icsHref,
  preview = false,
}: {
  event: EventContent;
  calendar: CalendarEvent;
  /** The .ics download (Apple Calendar, desktop Outlook). */
  icsHref: string;
  /** In the editor: the same page, but links and downloads are inert. */
  preview?: boolean;
}) {
  const t = messages.event;
  /** A real link on the public page; an inert look-alike in the editor's preview. */
  const action = (
    href: string,
    label: React.ReactNode,
    variant: "default" | "outline" = "outline",
    kind: "external" | "download" = "external",
  ) =>
    preview ? (
      <Button
        type="button"
        size="lg"
        variant={variant}
        aria-disabled="true"
        title={messages.qr.previewInactive}
        className="cursor-default"
      >
        {label}
      </Button>
    ) : (
      <Button asChild size="lg" variant={variant}>
        {kind === "download" ? (
          <a href={href} download>
            {label}
          </a>
        ) : (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        )}
      </Button>
    );

  return (
    <article className="@container grid gap-6">
      {event.coverImagePath && (
        <div className="relative aspect-[16/7] overflow-hidden rounded-2xl border border-line bg-surface">
          <Image
            src={eventCoverUrl(event.coverImagePath)}
            alt={t.coverAlt(event.title)}
            fill
            unoptimized
            priority
            className="object-cover"
          />
        </div>
      )}
      <h1 className="text-2xl font-semibold tracking-tight text-balance @lg:text-4xl">
        {event.title}
      </h1>

      <dl className="grid gap-4 rounded-2xl border border-line bg-surface p-5">
        <div className="flex gap-3">
          <CalendarDays className="mt-0.5 size-5 shrink-0 text-highlight" aria-hidden />
          <div className="grid gap-1">
            <dt className="sr-only">{t.when}</dt>
            <dd className="font-medium" data-testid="event-time">
              {formatEventRange(event.startsAt, event.endsAt, event.timeZone)}
            </dd>
            <dd className="text-sm text-fg-3">
              {t.timeZoneLabel(formatTimeZone(event.timeZone, event.startsAt))}
            </dd>
            <dd>
              <VisitorLocalTime
                startsAt={event.startsAt}
                endsAt={event.endsAt}
                timeZone={event.timeZone}
              />
            </dd>
          </div>
        </div>
        {event.venue && (
          <div className="flex gap-3">
            <MapPin className="mt-0.5 size-5 shrink-0 text-highlight" aria-hidden />
            <div>
              <dt className="sr-only">{t.where}</dt>
              <dd>{event.venue}</dd>
            </div>
          </div>
        )}
        {event.onlineUrl && (
          <div className="flex gap-3">
            <Video className="mt-0.5 size-5 shrink-0 text-highlight" aria-hidden />
            <div className="grid min-w-0 gap-2">
              <dt className="sr-only">{t.online}</dt>
              <dd>
                {preview ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-disabled="true"
                    title={messages.qr.previewInactive}
                  >
                    <ExternalLink aria-hidden /> {t.joinOnline}
                  </Button>
                ) : (
                  <Button asChild variant="outline" size="sm">
                    <a href={event.onlineUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink aria-hidden /> {t.joinOnline}
                    </a>
                  </Button>
                )}
              </dd>
            </div>
          </div>
        )}
      </dl>

      {event.description && (
        <p className="leading-relaxed break-words whitespace-pre-line">{event.description}</p>
      )}

      <section aria-labelledby="calendar-title" className="grid gap-3">
        <h2 id="calendar-title" className="font-medium">
          {t.addToCalendar}
        </h2>
        <div className="grid gap-2 @md:grid-cols-2">
          {action(
            googleCalendarUrl(calendar),
            <>
              <ExternalLink aria-hidden /> {t.googleCalendar}
            </>,
            "default",
          )}
          {action(
            icsHref,
            <>
              <Download aria-hidden /> {t.appleCalendar}
            </>,
            "outline",
            "download",
          )}
          {action(
            outlookWebUrl(calendar),
            <>
              <ExternalLink aria-hidden /> {t.outlookWeb}
            </>,
          )}
          {action(
            icsHref,
            <>
              <Download aria-hidden /> {t.outlookDesktop}
            </>,
            "outline",
            "download",
          )}
        </div>
        <p className="text-xs text-fg-3">{t.calendarHint}</p>
      </section>
    </article>
  );
}
