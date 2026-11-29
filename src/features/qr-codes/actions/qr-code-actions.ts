"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { requireUser } from "@/features/auth/queries";
import {
  createQrCodeCreateSchema,
  createQrCodeUpdateSchema,
  qrCodeIdSchema,
} from "@/features/qr-codes/schemas/qr-code-schema";
import type { ActionResult } from "@/types/action-result";
import { createQrSlug } from "@/lib/qr/create-slug";
import { campaignUtmValue } from "@/features/qr-codes/dynamic-url/lib/utm";
import { firstErrorPerField } from "@/lib/utils";
import { createSupabaseServerClient } from "@/supabase/server";

const UNIQUE_VIOLATION = "23505";
// qr_codes_campaign_owner_fkey: the campaign does not exist or belongs to someone else.
const FOREIGN_KEY_VIOLATION = "23503";
const MAX_SLUG_ATTEMPTS = 5;

function invalid(error: z.ZodError): ActionResult<never> {
  return {
    ok: false,
    error: messages.auth.genericError,
    fieldErrors: firstErrorPerField(error.issues),
  };
}

/** Inputs without a type are Dynamic URL codes (the only type before Event and Feedback). */
function withDefaultType(input: unknown): unknown {
  return input && typeof input === "object" && !("type" in input)
    ? { ...input, type: "url" }
    : input;
}

/** A cover image must be one the user uploaded to their own folder. */
function ownsCover(userId: string, path: string | null): boolean {
  return path === null || path.startsWith(`${userId}/`);
}

export async function createQrCode(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  // The style object is untrusted client JSON: the schema strips unknown keys and
  // rejects unsupported styles, unreadable colours and oversized/invalid logos.
  const parsed = createQrCodeCreateSchema(getPublicEnv().NEXT_PUBLIC_QR_BASE_URL).safeParse(
    withDefaultType(input),
  );
  if (!parsed.success) return invalid(parsed.error);
  const values = parsed.data;
  if (values.type === "event" && !ownsCover(user.id, values.event.coverImagePath)) {
    return { ok: false, error: messages.event.coverInvalid };
  }
  // URL codes redirect to their destination; Event and Feedback codes show their page.
  const typeColumns =
    values.type === "url"
      ? { type: "url", destination_url: values.destinationUrl, content: null }
      : {
          type: values.type,
          destination_url: null,
          content: values.type === "event" ? values.event : values.feedback,
        };

  const supabase = await createSupabaseServerClient();

  // A code in a campaign always carries that campaign's utm_campaign (kebab-case name),
  // whatever the form sent. RLS: only the user's own campaign is readable.
  const utm = { ...parsed.data.utm };
  if (parsed.data.campaignId) {
    const { data: campaign, error } = await supabase
      .from("campaigns")
      .select("name")
      .eq("id", parsed.data.campaignId)
      .maybeSingle();
    if (error) {
      console.error(`[qr-codes] create failed (${error.code})`);
      return { ok: false, error: messages.auth.genericError };
    }
    if (!campaign) return { ok: false, error: messages.qr.campaignNotFound };
    utm.utm_campaign = campaignUtmValue(campaign.name);
  }

  // The first attempt uses the slug shown in the preview. On the (astronomically
  // unlikely) collision a fresh slug is used; the detail page always renders the saved one.
  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
    const { data, error } = await supabase
      .from("qr_codes")
      .insert({
        user_id: user.id,
        name: parsed.data.name,
        ...typeColumns,
        slug: attempt === 0 ? parsed.data.slug : createQrSlug(),
        style: parsed.data.style,
        campaign_id: parsed.data.campaignId,
        ...utm,
      })
      .select("id")
      .single();

    if (!error) {
      revalidatePath("/dashboard", "layout");
      return { ok: true, data: { id: data.id } };
    }
    if (error.code === FOREIGN_KEY_VIOLATION) {
      return { ok: false, error: messages.qr.campaignNotFound };
    }
    if (error.code !== UNIQUE_VIOLATION) {
      console.error(`[qr-codes] create failed (${error.code})`);
      return { ok: false, error: messages.auth.genericError };
    }
  }
  console.error("[qr-codes] create failed: slug collisions exhausted");
  return { ok: false, error: messages.auth.genericError };
}

export async function updateQrCode(id: unknown, input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsedId = qrCodeIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: messages.qr.notFound };
  const parsed = createQrCodeUpdateSchema(getPublicEnv().NEXT_PUBLIC_QR_BASE_URL).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  // Write only the submitted fields: untouched columns (slug, style, campaign, other UTM
  // values) are never rewritten, so a rename cannot fail or clobber because of them.
  const { name, destinationUrl, utm, style, event, feedback } = parsed.data;
  // Type-specific settings only apply to a code of that type (the type never changes).
  const types = [
    (destinationUrl !== undefined || utm !== undefined) && "url",
    event !== undefined && "event",
    feedback !== undefined && "feedback",
  ].filter((v): v is "url" | "event" | "feedback" => Boolean(v));
  if (types.length > 1) return { ok: false, error: messages.qr.saveFailed };
  if (event && !ownsCover(user.id, event.coverImagePath)) {
    return { ok: false, error: messages.event.coverInvalid };
  }
  const patch = {
    ...(name !== undefined && { name }),
    ...(destinationUrl !== undefined && { destination_url: destinationUrl }),
    ...(style !== undefined && { style }),
    ...(event !== undefined && { content: event }),
    ...(feedback !== undefined && { content: feedback }),
    ...Object.fromEntries(Object.entries(utm ?? {}).filter(([, v]) => v !== undefined)),
  };
  if (Object.keys(patch).length === 0) return { ok: true, data: undefined };

  const supabase = await createSupabaseServerClient();
  // RLS restricts the update to the owner; slug and type are not writable at all. A code
  // in a campaign keeps the campaign's utm_campaign: changing it only matches standalone
  // codes. Type-specific settings only match a code of that type.
  const changesUtmCampaign = "utm_campaign" in patch;
  let query = supabase.from("qr_codes").update(patch).eq("id", parsedId.data);
  if (changesUtmCampaign) query = query.is("campaign_id", null);
  if (types.length === 1) query = query.eq("type", types[0]);
  const { data, error } = await query.select("id");

  if (error) {
    console.error(`[qr-codes] update failed (${error.code})`);
    return { ok: false, error: messages.qr.saveFailed };
  }
  if (!data?.length) {
    if (changesUtmCampaign) {
      const { data: existing } = await supabase
        .from("qr_codes")
        .select("id")
        .eq("id", parsedId.data)
        .maybeSingle();
      if (existing) return { ok: false, error: messages.utm.campaignLocked };
    }
    return { ok: false, error: messages.qr.notFound };
  }

  revalidatePath("/dashboard", "layout");
  return { ok: true, data: undefined };
}

export async function setQrCodeActive(id: unknown, isActive: unknown): Promise<ActionResult> {
  await requireUser();
  const parsedId = qrCodeIdSchema.safeParse(id);
  const parsedActive = z.boolean().safeParse(isActive);
  if (!parsedId.success || !parsedActive.success) {
    return { ok: false, error: messages.qr.notFound };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("qr_codes")
    .update({ is_active: parsedActive.data })
    .eq("id", parsedId.data)
    .select("id");

  if (error) {
    console.error(`[qr-codes] status update failed (${error.code})`);
    return { ok: false, error: messages.auth.genericError };
  }
  if (!data?.length) return { ok: false, error: messages.qr.notFound };

  revalidatePath("/dashboard", "layout");
  return { ok: true, data: undefined };
}
