import type { ResolvedAvatar } from "@/lib/profile/resolve-profile";

/** The one profile shape used by the header, user menu and profile page. */
export type ProfileView = {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  /** First-name fallback chain result; always non-empty. */
  displayName: string;
  avatar: ResolvedAvatar;
  avatarType: string | null;
  presetAvatarId: number | null;
  /** e.g. "google"; null for email/password accounts. */
  provider: string | null;
  providerAvatarUrl: string | null;
};
