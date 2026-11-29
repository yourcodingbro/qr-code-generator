import type { Metadata } from "next";
import { Suspense } from "react";

import { messages } from "@/config/messages";
import {
  PublicQrShell,
  PublicQrSkeleton,
  PublicQrUnavailable,
} from "@/features/qr-codes/components/public-qr-shell";
import { FeedbackPage } from "@/features/qr-codes/feedback/components/feedback-page";
import { getPublicQrPage } from "@/features/qr-codes/queries/public-page";

export const metadata: Metadata = {
  title: messages.publicPage.feedbackTitle,
  robots: { index: false, follow: false },
};

/** Public feedback form behind a Feedback QR code (no sign-in). */
export default function PublicFeedbackPage({ params }: PageProps<"/feedback/[slug]">) {
  return (
    <PublicQrShell>
      <Suspense fallback={<PublicQrSkeleton />}>
        <FeedbackContent params={params} />
      </Suspense>
    </PublicQrShell>
  );
}

async function FeedbackContent({ params }: { params: PageProps<"/feedback/[slug]">["params"] }) {
  const { slug } = await params;
  const page = await getPublicQrPage(slug, "feedback");
  if (page.status !== "ok" || page.type !== "feedback") {
    return <PublicQrUnavailable inactive={page.status === "inactive"} />;
  }
  return <FeedbackPage content={page.content} slug={slug} />;
}
