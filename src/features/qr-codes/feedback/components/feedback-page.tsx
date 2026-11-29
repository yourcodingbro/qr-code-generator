import type { FeedbackContent } from "@/features/qr-codes/feedback/schema";

import { FeedbackForm } from "./feedback-form";

/**
 * The public feedback page behind a Feedback QR code: title, prompt, the rating form and
 * its confirmation. The editor renders the same template in preview mode.
 */
export function FeedbackPage({
  content,
  slug,
  preview = false,
}: {
  content: FeedbackContent;
  slug: string;
  /** In the editor: never submits (shows the confirmation locally). */
  preview?: boolean;
}) {
  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-surface p-5 sm:p-8">
      <div className="grid gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{content.title}</h1>
        {content.prompt && <p className="text-fg-3">{content.prompt}</p>}
      </div>
      <FeedbackForm
        slug={slug}
        confirmationMessage={content.confirmationMessage}
        preview={preview}
      />
    </div>
  );
}
