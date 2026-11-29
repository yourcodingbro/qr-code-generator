"use server";

import { revalidatePath } from "next/cache";

import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { requireUser } from "@/features/auth/queries";
import { campaignIdSchema, createCampaignSchema } from "@/features/campaigns/schemas";
import { qrCodeIdSchema } from "@/features/qr-codes/schemas/qr-code-schema";
import { campaignUtmValue } from "@/features/qr-codes/dynamic-url/lib/utm";
import { firstErrorPerField } from "@/lib/utils";
import { createSupabaseServerClient } from "@/supabase/server";
import type { ActionResult } from "@/types/action-result";

// Writes run as the signed-in user. RLS limits them to the user's own rows and the
// (campaign_id, user_id) foreign key only accepts the user's own campaigns.

const FOREIGN_KEY_VIOLATION = "23503";
const t = messages.campaigns;

function refresh() {
  revalidatePath("/dashboard", "layout");
}

export async function createCampaign(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = createCampaignSchema(getPublicEnv().NEXT_PUBLIC_QR_BASE_URL).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: messages.auth.genericError,
      fieldErrors: firstErrorPerField(parsed.error.issues),
    };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("campaigns")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      default_destination_url: parsed.data.defaultDestinationUrl,
    })
    .select("id")
    .single();
  if (error) {
    console.error(`[campaigns] create failed (${error.code})`);
    return { ok: false, error: messages.auth.genericError };
  }
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function updateCampaign(id: unknown, input: unknown): Promise<ActionResult> {
  await requireUser();
  const parsedId = campaignIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: t.notFound };
  const parsed = createCampaignSchema(getPublicEnv().NEXT_PUBLIC_QR_BASE_URL).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: messages.auth.genericError,
      fieldErrors: firstErrorPerField(parsed.error.issues),
    };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("campaigns")
    .update({
      name: parsed.data.name,
      default_destination_url: parsed.data.defaultDestinationUrl,
    })
    .eq("id", parsedId.data)
    .select("id");
  if (error) {
    console.error(`[campaigns] update failed (${error.code})`);
    return { ok: false, error: messages.auth.genericError };
  }
  if (!data?.length) return { ok: false, error: t.notFound };
  refresh();
  return { ok: true, data: undefined };
}

/**
 * Adds one of the user's standalone codes to the campaign. A code belongs to at most one
 * campaign: to move it, it has to be removed from its current campaign first.
 */
export async function assignQrToCampaign(
  campaignId: unknown,
  qrCodeId: unknown,
): Promise<ActionResult> {
  await requireUser();
  const cid = campaignIdSchema.safeParse(campaignId);
  const qid = qrCodeIdSchema.safeParse(qrCodeId);
  if (!cid.success || !qid.success) return { ok: false, error: messages.qr.notFound };

  const supabase = await createSupabaseServerClient();
  // RLS: only the user's own campaign is readable (and the FK enforces it on write).
  const { data: campaign, error: campaignError } = await supabase
    .from("campaigns")
    .select("name")
    .eq("id", cid.data)
    .maybeSingle();
  if (campaignError) {
    console.error(`[campaigns] assign failed (${campaignError.code})`);
    return { ok: false, error: messages.auth.genericError };
  }
  if (!campaign) return { ok: false, error: t.notFound };

  // One atomic UPDATE: it only matches a code that is not in any campaign, and sets the
  // campaign and its utm_campaign together (replacing any earlier value; other UTM fields
  // stay). Under concurrent requests Postgres re-checks "campaign_id is null" after the
  // row lock is released, so only one assignment can win.
  const { data, error } = await supabase
    .from("qr_codes")
    .update({ campaign_id: cid.data, utm_campaign: campaignUtmValue(campaign.name) })
    .eq("id", qid.data)
    .is("campaign_id", null)
    .select("id");
  if (error?.code === FOREIGN_KEY_VIOLATION) return { ok: false, error: t.notFound };
  if (error) {
    console.error(`[campaigns] assign failed (${error.code})`);
    return { ok: false, error: messages.auth.genericError };
  }
  if (!data?.length) {
    // Nothing matched: the code is already in a campaign, or is not the user's (RLS).
    const { data: existing } = await supabase
      .from("qr_codes")
      .select("id")
      .eq("id", qid.data)
      .maybeSingle();
    return { ok: false, error: existing ? t.alreadyAssigned : messages.qr.notFound };
  }
  refresh();
  return { ok: true, data: undefined };
}

/**
 * Detaches a code from the campaign and clears its stored utm_campaign in the same
 * UPDATE (even a manually entered one). The slug, the base destination (including any
 * utm_campaign written into the URL itself), the other UTM fields and every scan event
 * stay as they are.
 */
export async function removeQrFromCampaign(
  campaignId: unknown,
  qrCodeId: unknown,
): Promise<ActionResult> {
  await requireUser();
  const cid = campaignIdSchema.safeParse(campaignId);
  const qid = qrCodeIdSchema.safeParse(qrCodeId);
  if (!cid.success || !qid.success) return { ok: false, error: messages.qr.notFound };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("qr_codes")
    .update({ campaign_id: null, utm_campaign: null })
    .eq("id", qid.data)
    .eq("campaign_id", cid.data)
    .select("id");
  if (error) {
    console.error(`[campaigns] remove failed (${error.code})`);
    return { ok: false, error: messages.auth.genericError };
  }
  if (!data?.length) return { ok: false, error: messages.qr.notFound };
  refresh();
  return { ok: true, data: undefined };
}
