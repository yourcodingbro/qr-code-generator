// Shared avatar upload rules (client checks + server re-validation).
export const AVATAR_BUCKET = "avatars";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
/** Square size the client crops and resizes to before uploading. */
export const AVATAR_OUTPUT_SIZE = 512;
export const AVATAR_MIME_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type AvatarExtension = (typeof AVATAR_MIME_TYPES)[keyof typeof AVATAR_MIME_TYPES];
export type AvatarFileError = "empty" | "type" | "size";

/** SVG and every other type are rejected; only JPEG, PNG and WebP up to 2 MB. */
export function validateAvatarFile(file: { type: string; size: number }): AvatarFileError | null {
  if (file.size <= 0) return "empty";
  if (!(file.type in AVATAR_MIME_TYPES)) return "type";
  if (file.size > AVATAR_MAX_BYTES) return "size";
  return null;
}

/** Content sniffing: the stored bytes must really be the claimed image type. */
export function detectImageExtension(bytes: Uint8Array): AvatarExtension | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (
    b.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)
  ) {
    return "png";
  }
  if (
    b.length >= 12 &&
    String.fromCharCode(...b.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...b.slice(8, 12)) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

/** Unique per upload so browsers/CDNs never show a stale avatar. */
export function buildAvatarPath(userId: string, ext: AvatarExtension, timestamp: number): string {
  return `${userId}/avatar-${Math.trunc(timestamp)}.${ext}`;
}

const AVATAR_PATH = /^([0-9a-f-]{36})\/avatar-(\d{1,20})\.(jpg|png|webp)$/;

/** Same rule as the profiles_avatar_consistency check constraint. */
export function parseOwnAvatarPath(userId: string, path: string): { ext: AvatarExtension } | null {
  const m = AVATAR_PATH.exec(path);
  if (!m || m[1] !== userId) return null;
  return { ext: m[3] as AvatarExtension };
}
