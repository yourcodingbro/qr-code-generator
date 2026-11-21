"use server";

import { revalidatePath } from "next/cache";

import { messages } from "@/config/messages";
import { requireUser } from "@/features/auth/queries";
import { presetAvatarIdSchema, profileNamesSchema } from "@/features/profile/schemas";
import type { ActionResult } from "@/features/qr-codes/types";
import {
  AVATAR_BUCKET,
  AVATAR_MAX_BYTES,
  detectImageExtension,
  parseOwnAvatarPath,
} from "@/lib/profile/avatar-upload";
import { parseProviderMetadata } from "@/lib/profile/resolve-profile";
import { createSupabaseServerClient } from "@/supabase/server";

// All writes use the signed-in user's client: RLS and the profiles/storage
// policies are the authorization boundary (never the secret key).

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
const t = messages.profile;

/** The header/user menu live in the layout; re-render it with fresh data. */
function refreshProfileViews() {
  revalidatePath("/", "layout");
}

/** Removes the user's uploaded avatars except `keep`. Only ever lists the user's own folder. */
async function removeOtherUploads(supabase: Supabase, userId: string, keep: string | null) {
  const { data } = await supabase.storage.from(AVATAR_BUCKET).list(userId, { limit: 100 });
  const stale = (data ?? []).map((f) => `${userId}/${f.name}`).filter((path) => path !== keep);
  if (stale.length) await supabase.storage.from(AVATAR_BUCKET).remove(stale);
}

export async function updateProfileNames(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = profileNamesSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, error: messages.auth.genericError, fieldErrors };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ first_name: parsed.data.firstName, last_name: parsed.data.lastName })
    .eq("id", user.id)
    .select("id");
  if (error || !data?.length) {
    console.error(`[profile] name update failed (${error?.code ?? "no row"})`);
    return { ok: false, error: messages.auth.genericError };
  }
  refreshProfileViews();
  return { ok: true, data: undefined };
}

export async function setPresetAvatar(id: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = presetAvatarIdSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: t.avatarFailed };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ avatar_type: "preset", preset_avatar_id: parsed.data, avatar_url: null })
    .eq("id", user.id)
    .select("id");
  if (error || !data?.length) {
    console.error(`[profile] preset avatar failed (${error?.code ?? "no row"})`);
    return { ok: false, error: t.avatarFailed };
  }
  await removeOtherUploads(supabase, user.id, null);
  refreshProfileViews();
  return { ok: true, data: undefined };
}

/** Uses the identity provider's image (e.g. Google) as-is; it is not re-uploaded. */
export async function setProviderAvatar(): Promise<ActionResult> {
  const user = await requireUser();
  const avatarUrl = parseProviderMetadata(user.userMetadata).avatarUrl;
  if (user.provider === "email" || !avatarUrl) return { ok: false, error: t.avatarFailed };

  const supabase = await createSupabaseServerClient();
  // The database guard re-checks that the URL is this user's own provider image.
  const { data, error } = await supabase
    .from("profiles")
    .update({ avatar_type: "provider", avatar_url: avatarUrl, preset_avatar_id: null })
    .eq("id", user.id)
    .select("id");
  if (error || !data?.length) {
    console.error(`[profile] provider avatar failed (${error?.code ?? "no row"})`);
    return { ok: false, error: t.avatarFailed };
  }
  await removeOtherUploads(supabase, user.id, null);
  refreshProfileViews();
  return { ok: true, data: undefined };
}

/**
 * Called after the browser uploaded to <userId>/avatar-<n>.<ext>. Re-validates on
 * the server (own folder, size, real image bytes) before selecting it.
 */
export async function finalizeAvatarUpload(path: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const own = typeof path === "string" ? parseOwnAvatarPath(user.id, path) : null;
  if (!own || typeof path !== "string") return { ok: false, error: t.invalidUpload };

  const supabase = await createSupabaseServerClient();
  const bucket = supabase.storage.from(AVATAR_BUCKET);
  const { data: blob, error: downloadError } = await bucket.download(path);
  if (downloadError || !blob) return { ok: false, error: t.invalidUpload };

  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.byteLength > AVATAR_MAX_BYTES || detectImageExtension(bytes) !== own.ext) {
    await bucket.remove([path]);
    return { ok: false, error: t.invalidUpload };
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ avatar_type: "upload", avatar_url: path, preset_avatar_id: null })
    .eq("id", user.id)
    .select("id");
  if (error || !data?.length) {
    console.error(`[profile] upload avatar failed (${error?.code ?? "no row"})`);
    await bucket.remove([path]);
    return { ok: false, error: t.avatarFailed };
  }
  await removeOtherUploads(supabase, user.id, path);
  refreshProfileViews();
  return { ok: true, data: undefined };
}
