import type { Tables } from "@/types/database";

export type QrCode = Tables<"qr_codes">;
/** Columns the list query selects (skips the possibly large style column). */
export type QrCodeListItem = Pick<
  QrCode,
  "id" | "user_id" | "name" | "slug" | "destination_url" | "is_active" | "created_at" | "updated_at"
>;
