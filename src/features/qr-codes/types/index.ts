import type { Tables } from "@/types/database";

export type QrCode = Tables<"qr_codes">;
/** List rows omit the (possibly large) style column. */
export type QrCodeListItem = Omit<QrCode, "style">;
