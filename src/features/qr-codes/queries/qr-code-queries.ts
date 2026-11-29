import "server-only";

import { requireUser } from "@/features/auth/queries";
import { qrCodeIdSchema } from "@/features/qr-codes/schemas/qr-code-schema";
import type { QrCode, QrCodeListItem } from "@/features/qr-codes/types";
import { createSupabaseServerClient } from "@/supabase/server";

export async function listQrCodes(limit = 200): Promise<QrCodeListItem[]> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("qr_codes")
    .select("id, user_id, name, slug, type, destination_url, is_active, created_at, updated_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Failed to load QR codes (${error.code})`);
  return data;
}

/** Returns null for unknown ids and for QR codes owned by someone else (RLS). */
export async function getQrCode(id: string): Promise<QrCode | null> {
  await requireUser();
  if (!qrCodeIdSchema.safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("qr_codes").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to load QR code (${error.code})`);
  return data;
}
