import type { Tables } from "@/types/database";

export type QrCode = Tables<"qr_codes">;
/** Columns the list query selects (skips the possibly large style and content columns). */
export type QrCodeListItem = Pick<
  QrCode,
  | "id"
  | "user_id"
  | "name"
  | "slug"
  | "type"
  | "destination_url"
  | "is_active"
  | "created_at"
  | "updated_at"
>;

/** Dynamic URL (redirect), Event page or Feedback form; fixed when the code is created. */
export const QR_TYPES = ["url", "event", "feedback"] as const;
export type QrType = (typeof QR_TYPES)[number];

export function isQrType(value: unknown): value is QrType {
  return QR_TYPES.includes(value as QrType);
}

/** Unknown values (should not happen: the database checks the type) count as URL codes. */
export function qrTypeOf(row: { type: string }): QrType {
  return isQrType(row.type) ? row.type : "url";
}

/**
 * What a list shows as a code's destination: the URL a Dynamic URL code redirects to, or
 * the kind of page an Event / Feedback code opens.
 */
export function qrTargetLabel(
  type: QrType,
  destinationUrl: string | null,
  labels: Record<QrType, { target: string }>,
): string {
  return type === "url" && destinationUrl ? destinationUrl : labels[type].target;
}
