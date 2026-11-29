import type { Metadata } from "next";
import { Suspense } from "react";

import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import {
  PublicQrShell,
  PublicQrSkeleton,
  PublicQrUnavailable,
} from "@/features/qr-codes/components/public-qr-shell";
import { eventCalendarData } from "@/features/qr-codes/events/calendar-data";
import { EventPage } from "@/features/qr-codes/events/components/event-page";
import { getPublicQrPage } from "@/features/qr-codes/queries/public-page";

export const metadata: Metadata = {
  title: messages.publicPage.eventTitle,
  robots: { index: false, follow: false },
};

/** Public event page behind an Event QR code (visitors arrive from /r/[slug]). */
export default function PublicEventPage({ params }: PageProps<"/events/[slug]">) {
  return (
    <PublicQrShell>
      <Suspense fallback={<PublicQrSkeleton />}>
        <EventContent params={params} />
      </Suspense>
    </PublicQrShell>
  );
}

async function EventContent({ params }: { params: PageProps<"/events/[slug]">["params"] }) {
  const { slug } = await params;
  const page = await getPublicQrPage(slug, "event");
  if (page.status !== "ok" || page.type !== "event") {
    return <PublicQrUnavailable inactive={page.status === "inactive"} />;
  }
  const base = getPublicEnv().NEXT_PUBLIC_QR_BASE_URL;
  return (
    <EventPage
      event={page.content}
      calendar={eventCalendarData(page, slug, base)}
      icsHref={`/events/${encodeURIComponent(slug)}/calendar.ics`}
    />
  );
}
