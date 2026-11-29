import { getPublicEnv } from "@/config/env";

import { EVENT_COVER_BUCKET } from "./schema";

export const EVENT_COVER_MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const EVENT_COVER_MAX_BYTES = 2 * 1024 * 1024;
export const EVENT_COVER_MAX_WIDTH = 1600;
export const EVENT_COVER_INPUT_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Public URL of an uploaded cover (the bucket is public; paths are unguessable uuids). */
export function eventCoverUrl(path: string): string {
  return `${getPublicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${EVENT_COVER_BUCKET}/${path}`;
}
