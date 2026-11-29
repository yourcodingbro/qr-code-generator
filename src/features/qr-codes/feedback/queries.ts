import "server-only";

import { requireUser } from "@/features/auth/queries";
import { qrCodeIdSchema } from "@/features/qr-codes/schemas/qr-code-schema";
import { createSupabaseServerClient } from "@/supabase/server";

import { FEEDBACK_PAGE_SIZE } from "./schema";

export type FeedbackSummary = {
  responseCount: number;
  /** Over every saved rating of the code (null without responses). */
  averageRating: number | null;
};

export type FeedbackResponse = {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
};

export type FeedbackResponsePage = {
  responses: FeedbackResponse[];
  page: number;
  pageCount: number;
};

// Both run as the signed-in user: RLS only returns responses of the user's own codes, so
// another account sees no responses (count 0, no average) for a code it does not own.

export async function getFeedbackSummary(qrCodeId: string): Promise<FeedbackSummary> {
  await requireUser();
  if (!qrCodeIdSchema.safeParse(qrCodeId).success) return { responseCount: 0, averageRating: null };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_feedback_summary", { p_qr_code_id: qrCodeId });
  if (error) throw new Error(`Failed to load feedback summary (${error.code})`);
  const row = data[0];
  return {
    responseCount: Number(row?.response_count ?? 0),
    averageRating: row?.average_rating == null ? null : Number(row.average_rating),
  };
}

/** One page of responses, newest first (a requested page past the end shows the last one). */
export async function listFeedbackResponses(
  qrCodeId: string,
  requestedPage: number,
  totalCount: number,
): Promise<FeedbackResponsePage> {
  await requireUser();
  const pageCount = Math.max(1, Math.ceil(totalCount / FEEDBACK_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), pageCount);
  if (totalCount === 0) return { responses: [], page, pageCount };

  const supabase = await createSupabaseServerClient();
  const from = (page - 1) * FEEDBACK_PAGE_SIZE;
  const { data, error } = await supabase
    .from("qr_feedback_responses")
    .select("id, rating, comment, created_at")
    .eq("qr_code_id", qrCodeId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + FEEDBACK_PAGE_SIZE - 1);
  if (error) throw new Error(`Failed to load feedback (${error.code})`);
  return {
    responses: data.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
    })),
    page,
    pageCount,
  };
}
