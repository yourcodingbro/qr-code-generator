"use server";

import { messages } from "@/config/messages";
import { createSupabaseServerClient } from "@/supabase/server";
import type { ActionResult } from "@/types/action-result";
import { firstErrorPerField } from "@/lib/utils";

import { feedbackSubmissionSchema } from "./schema";

/**
 * A visitor's rating (and optional comment) for a Feedback code. No sign-in: the
 * submit_feedback function only accepts active Feedback codes, validates again and
 * stores a repeated submission key once (double clicks, retries).
 */
export async function submitFeedback(input: unknown): Promise<ActionResult> {
  const t = messages.feedback;
  const parsed = feedbackSubmissionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: t.submitFailed,
      fieldErrors: firstErrorPerField(parsed.error.issues),
    };
  }
  const { slug, rating, comment, submissionKey } = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("submit_feedback", {
    p_slug: slug,
    p_rating: rating,
    p_comment: comment,
    p_submission_key: submissionKey,
  });
  if (error) {
    console.error(`[feedback] submit failed (${error.code})`);
    return { ok: false, error: t.submitFailed };
  }
  if (data === "not_found") return { ok: false, error: t.unavailable };
  if (data !== "ok") return { ok: false, error: t.submitFailed };
  return { ok: true, data: undefined };
}
