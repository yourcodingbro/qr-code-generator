"use client";

import { createSupabaseBrowserClient } from "@/supabase/browser";

import {
  EVENT_COVER_INPUT_TYPES,
  EVENT_COVER_MAX_BYTES,
  EVENT_COVER_MAX_INPUT_BYTES,
  EVENT_COVER_MAX_WIDTH,
} from "./cover";
import { EVENT_COVER_BUCKET } from "./schema";

/** Downscales to at most 1600 px wide and re-encodes (WebP, PNG where WebP is missing). */
async function prepareCover(file: File): Promise<Blob> {
  if (!EVENT_COVER_INPUT_TYPES.includes(file.type) || file.size > EVENT_COVER_MAX_INPUT_BYTES) {
    throw new Error("unsupported input");
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, EVENT_COVER_MAX_WIDTH / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", quality));
    if (blob && blob.size <= EVENT_COVER_MAX_BYTES) return blob;
  }
  throw new Error("too large");
}

/**
 * Uploads a cover to "<user id>/<uuid>.<ext>" with the user's own session (Storage RLS
 * only allows the user's folder) and returns the stored path.
 */
export async function uploadEventCover(file: File): Promise<string> {
  const blob = await prepareCover(file);
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("no session");
  const ext = blob.type === "image/png" ? "png" : "webp";
  const path = `${data.user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(EVENT_COVER_BUCKET)
    .upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw new Error("upload failed");
  return path;
}
