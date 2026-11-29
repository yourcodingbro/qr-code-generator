import "server-only";

import { parseEventContent, type EventContent } from "@/features/qr-codes/events/schema";
import { parseFeedbackContent, type FeedbackContent } from "@/features/qr-codes/feedback/schema";
import { isValidQrSlug } from "@/lib/qr/create-slug";
import { createSupabaseServerClient } from "@/supabase/server";

export type PublicQrPage =
  | { status: "unavailable" }
  | { status: "inactive" }
  | { status: "ok"; type: "event"; id: string; updatedAt: string; content: EventContent }
  | { status: "ok"; type: "feedback"; id: string; updatedAt: string; content: FeedbackContent };

/**
 * The public page of an Event or Feedback code, for anonymous visitors. Reads through
 * get_public_qr_page (only the public fields; no service key), never URL codes.
 */
export async function getPublicQrPage(
  slug: string,
  type: "event" | "feedback",
): Promise<PublicQrPage> {
  if (!isValidQrSlug(slug)) return { status: "unavailable" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_qr_page", { p_slug: slug });
  if (error) throw new Error(`Failed to load page (${error.code})`);
  const row = data[0];
  if (!row || row.type !== type) return { status: "unavailable" };
  if (!row.is_active) return { status: "inactive" };

  if (type === "event") {
    const content = parseEventContent(row.content);
    return content
      ? { status: "ok", type, id: row.id, updatedAt: row.updated_at, content }
      : { status: "unavailable" };
  }
  const content = parseFeedbackContent(row.content);
  return content
    ? { status: "ok", type, id: row.id, updatedAt: row.updated_at, content }
    : { status: "unavailable" };
}
