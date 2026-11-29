import { z } from "zod";

import { messages } from "@/config/messages";

const t = messages.feedback;

export const FEEDBACK_COMMENT_MAX_LENGTH = 1000;
export const FEEDBACK_PAGE_SIZE = 10;

/** The owner's settings, stored in qr_codes.content for a Feedback code. */
export const feedbackContentSchema = z.object({
  title: z.string().trim().min(1, { error: t.titleRequired }).max(120, { error: t.titleTooLong }),
  prompt: z.string().trim().max(300, { error: t.promptTooLong }),
  confirmationMessage: z
    .string()
    .trim()
    .min(1, { error: t.confirmationRequired })
    .max(300, { error: t.confirmationTooLong }),
});

export type FeedbackContent = z.output<typeof feedbackContentSchema>;
export type FeedbackFormInput = z.input<typeof feedbackContentSchema>;

export function defaultFeedbackForm(): FeedbackFormInput {
  return {
    title: t.defaults.title,
    prompt: t.defaults.prompt,
    confirmationMessage: t.defaults.confirmation,
  };
}

export function parseFeedbackContent(value: unknown): FeedbackContent | null {
  const parsed = feedbackContentSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** A visitor's submission (validated in the server action and again in submit_feedback). */
export const feedbackSubmissionSchema = z.object({
  slug: z.string().regex(/^[A-Za-z0-9]{10}$/),
  rating: z.coerce
    .number({ error: t.ratingRequired })
    .int({ error: t.ratingRequired })
    .min(1, { error: t.ratingRequired })
    .max(5, { error: t.ratingRequired }),
  comment: z
    .string()
    .trim()
    .max(FEEDBACK_COMMENT_MAX_LENGTH, { error: t.commentTooLong })
    .optional()
    .transform((v) => (v ? v : null)),
  /** Generated once per form view: resubmitting the same form is stored once. */
  submissionKey: z.uuid(),
});

export type FeedbackSubmission = z.input<typeof feedbackSubmissionSchema>;
