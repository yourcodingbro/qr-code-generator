"use client";

import { getPublicEnv } from "@/config/env";
import {
  AVATAR_BUCKET,
  AVATAR_MAX_BYTES,
  AVATAR_MIME_TYPES,
  AVATAR_OUTPUT_SIZE,
  type AvatarExtension,
} from "@/lib/profile/avatar-upload";
import { createSupabaseBrowserClient } from "@/supabase/browser";

/** Center-crops to a square and resizes, so the stored avatar is always 1:1. */
export async function prepareAvatarImage(
  file: File,
): Promise<{ blob: Blob; ext: AvatarExtension }> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(AVATAR_OUTPUT_SIZE, side);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.9),
  );
  if (!blob) throw new Error("encode failed");
  // Browsers without WebP encoding fall back to PNG.
  const ext = AVATAR_MIME_TYPES[blob.type as keyof typeof AVATAR_MIME_TYPES];
  if (!ext || blob.size > AVATAR_MAX_BYTES) throw new Error("unsupported output");
  return { blob, ext };
}

/**
 * Uploads with progress (supabase-js has no progress callback) to the Storage
 * REST endpoint using the user's own session; Storage RLS limits the path to
 * the user's folder.
 */
export async function uploadAvatar(
  path: string,
  blob: Blob,
  onProgress: (percent: number) => void,
): Promise<void> {
  const { data } = await createSupabaseBrowserClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("no session");
  const env = getPublicEnv();
  const url = `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${AVATAR_BUCKET}/${path}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader("Content-Type", blob.type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`));
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(blob);
  });
}
