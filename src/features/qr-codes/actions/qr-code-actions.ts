"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { requireUser } from "@/features/auth/queries";
import {
  createQrCodeCreateSchema,
  createQrCodeFormSchema,
  qrCodeIdSchema,
} from "@/features/qr-codes/schemas/qr-code-schema";
import type { ActionResult } from "@/features/qr-codes/types";
import { createQrSlug } from "@/lib/qr/create-slug";
import { qrStyleSchema } from "@/lib/qr/qr-style";
import { createSupabaseServerClient } from "@/supabase/server";

const UNIQUE_VIOLATION = "23505";
const MAX_SLUG_ATTEMPTS = 5;

function invalid(error: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, error: messages.auth.genericError, fieldErrors };
}

export async function createQrCode(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  // The style object is untrusted client JSON: the schema strips unknown keys and
  // rejects unsupported styles, unreadable colours and oversized/invalid logos.
  const parsed = createQrCodeCreateSchema(getPublicEnv().NEXT_PUBLIC_QR_BASE_URL).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createSupabaseServerClient();

  // The first attempt uses the slug shown in the preview. On the (astronomically
  // unlikely) collision a fresh slug is used; the detail page always renders the saved one.
  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
    const { data, error } = await supabase
      .from("qr_codes")
      .insert({
        user_id: user.id,
        name: parsed.data.name,
        destination_url: parsed.data.destinationUrl,
        slug: attempt === 0 ? parsed.data.slug : createQrSlug(),
        style: parsed.data.style,
      })
      .select("id")
      .single();

    if (!error) {
      revalidatePath("/dashboard", "layout");
      return { ok: true, data: { id: data.id } };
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
  await requireUser();
  const parsedId = qrCodeIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: messages.qr.notFound };
  const parsed = createQrCodeFormSchema(getPublicEnv().NEXT_PUBLIC_QR_BASE_URL).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createSupabaseServerClient();
  // RLS restricts the update to the owner; slug is not writable at all.
  const { data, error } = await supabase
    .from("qr_codes")
    .update({ name: parsed.data.name, destination_url: parsed.data.destinationUrl })
    .eq("id", parsedId.data)
    .select("id");

  if (error) {
    console.error(`[qr-codes] update failed (${error.code})`);
    return { ok: false, error: messages.auth.genericError };
  }
  if (!data?.length) return { ok: false, error: messages.qr.notFound };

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

/** Explicitly saves a new appearance. The style is untrusted JSON and re-validated here. */
export async function updateQrCodeStyle(id: unknown, style: unknown): Promise<ActionResult> {
  await requireUser();
  const parsedId = qrCodeIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: messages.qr.notFound };
  const parsedStyle = qrStyleSchema.safeParse(style);
  if (!parsedStyle.success) return { ok: false, error: messages.qr.styleInvalid };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("qr_codes")
    .update({ style: parsedStyle.data })
    .eq("id", parsedId.data)
    .select("id");

  if (error) {
    console.error(`[qr-codes] style update failed (${error.code})`);
    return { ok: false, error: messages.auth.genericError };
  }
  if (!data?.length) return { ok: false, error: messages.qr.notFound };

  revalidatePath("/dashboard", "layout");
  return { ok: true, data: undefined };
}
