import "server-only";

import { cache } from "react";

import { getCurrentUser } from "@/features/auth/queries";
import type { ProfileView } from "@/features/profile/types";
import { AVATAR_BUCKET, parseOwnAvatarPath } from "@/lib/profile/avatar-upload";
import {
  parseProviderMetadata,
  resolveAvatar,
  resolveFirstName,
} from "@/lib/profile/resolve-profile";
import { initialsOf } from "@/lib/string";
import { createSupabaseServerClient } from "@/supabase/server";

const SIGNED_URL_SECONDS = 60 * 60;

/**
 * Request-scoped (React cache) profile for the signed-in user. Reads through
 * the user's own client, so RLS applies; never shared or cached across users.
 * getCurrentUser() keeps the existing connection() request-time boundary.
 */
export const getCurrentProfile = cache(async (): Promise<ProfileView | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("first_name, last_name, avatar_type, avatar_url, preset_avatar_id")
    .eq("id", user.id)
    .maybeSingle();
  if (error) console.error(`[profile] load failed (${error.code})`);

  // Private bucket: uploaded avatars are shown through a short-lived signed URL.
  let uploadUrl: string | null = null;
  if (profile?.avatar_type === "upload" && profile.avatar_url) {
    if (parseOwnAvatarPath(user.id, profile.avatar_url)) {
      const { data } = await supabase.storage
        .from(AVATAR_BUCKET)
        .createSignedUrl(profile.avatar_url, SIGNED_URL_SECONDS);
      uploadUrl = data?.signedUrl ?? null;
    }
  }

  const metadata = parseProviderMetadata(user.userMetadata);
  const displayName = resolveFirstName({ profile, metadata, email: user.email });
  const initials = initialsOf(profile?.first_name ?? displayName, profile?.last_name);

  return {
    id: user.id,
    email: user.email,
    firstName: profile?.first_name ?? null,
    lastName: profile?.last_name ?? null,
    displayName,
    avatar: resolveAvatar({ profile, metadata, uploadUrl, initials }),
    avatarType: profile?.avatar_type ?? null,
    presetAvatarId: profile?.preset_avatar_id ?? null,
    provider: user.provider === "email" ? null : user.provider,
    providerAvatarUrl: user.provider === "email" ? null : metadata.avatarUrl,
  };
});
