import { getPresetAvatar } from "./avatar-presets";

// Canonical profile resolution. The only other place that reads provider
// metadata is the database trigger public.profile_seed (initial values on sign-up).

export const AVATAR_TYPES = ["provider", "upload", "preset"] as const;
export type AvatarType = (typeof AVATAR_TYPES)[number];

export const FALLBACK_DISPLAY_NAME = "Felhasználó";

export type ProfileRecord = {
  first_name: string | null;
  last_name: string | null;
  avatar_type: string | null;
  avatar_url: string | null;
  preset_avatar_id: number | null;
};

export type ProviderMetadata = {
  givenName: string | null;
  familyName: string | null;
  fullName: string | null;
  avatarUrl: string | null;
};

export type ResolvedAvatar = {
  kind: "upload" | "preset" | "provider" | "initials";
  src: string | null;
  initials: string;
};

function text(value: unknown, max = 200): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed ? trimmed.slice(0, max) : null;
}

function httpsUrl(value: unknown): string | null {
  const v = text(value, 2048);
  if (!v) return null;
  try {
    return new URL(v).protocol === "https:" ? v : null;
  } catch {
    return null;
  }
}

/** Reads Supabase/Google user_metadata keys with safe fallbacks. */
export function parseProviderMetadata(meta: unknown): ProviderMetadata {
  const m = meta && typeof meta === "object" ? (meta as Record<string, unknown>) : {};
  return {
    givenName: text(m.given_name, 50),
    familyName: text(m.family_name, 50),
    fullName: text(m.full_name) ?? text(m.name),
    avatarUrl: httpsUrl(m.avatar_url) ?? httpsUrl(m.picture),
  };
}

function emailUsername(email: string | null | undefined): string | null {
  const local = email?.split("@")[0]?.split("+")[0];
  return text(local, 50);
}

/** profiles.first_name -> given_name -> first word of full_name -> email username -> fallback. */
export function resolveFirstName(input: {
  profile: Pick<ProfileRecord, "first_name"> | null;
  metadata: ProviderMetadata;
  email: string | null;
}): string {
  return (
    text(input.profile?.first_name, 50) ??
    input.metadata.givenName ??
    text(input.metadata.fullName?.split(" ")[0], 50) ??
    emailUsername(input.email) ??
    FALLBACK_DISPLAY_NAME
  );
}

export function initialsOf(...parts: (string | null | undefined)[]): string {
  const letters = parts
    .flatMap((p) => (p ?? "").split(/[\s._-]+/))
    .filter(Boolean)
    .map((w) => w[0]!.toLocaleUpperCase("hu-HU"));
  return letters.slice(0, 2).join("") || "?";
}

/**
 * Uploaded (if selected and a signed URL exists) -> preset (if selected) ->
 * provider image (saved or from metadata) -> initials.
 */
export function resolveAvatar(input: {
  profile: ProfileRecord | null;
  metadata: ProviderMetadata;
  uploadUrl: string | null;
  initials: string;
}): ResolvedAvatar {
  const { profile, metadata, uploadUrl, initials } = input;
  if (profile?.avatar_type === "upload" && uploadUrl) {
    return { kind: "upload", src: uploadUrl, initials };
  }
  const preset =
    profile?.avatar_type === "preset" ? getPresetAvatar(profile.preset_avatar_id) : null;
  if (preset) return { kind: "preset", src: preset.src, initials };
  const providerSrc =
    (profile?.avatar_type === "provider" ? httpsUrl(profile.avatar_url) : null) ??
    metadata.avatarUrl;
  if (providerSrc) return { kind: "provider", src: providerSrc, initials };
  return { kind: "initials", src: null, initials };
}
