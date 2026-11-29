"use client";

import { useWatch } from "react-hook-form";

import { eventCalendarData } from "@/features/qr-codes/events/calendar-data";
import { previewEventContent } from "@/features/qr-codes/events/preview";
import type { EventFormInput } from "@/features/qr-codes/events/schema";
import { publicQrPagePath } from "@/lib/qr/public-page";

import { EventPage } from "./event-page";

/** The public event page in preview mode, from the editor's current (unsaved) values. */
export function EventPagePreview({ slug, qrBaseUrl }: { slug: string; qrBaseUrl: string }) {
  const values = useWatch<{ event: EventFormInput }, "event">({ name: "event" });
  const content = previewEventContent(values ?? {});
  const calendar = eventCalendarData(
    { id: "preview", updatedAt: new Date(0).toISOString(), content },
    slug,
    qrBaseUrl,
  );
  return (
    <EventPage
      event={content}
      calendar={calendar}
      icsHref={`${publicQrPagePath("event", slug)}/calendar.ics`}
      preview
    />
  );
}
