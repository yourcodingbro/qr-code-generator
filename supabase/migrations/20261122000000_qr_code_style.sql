-- Persist the QR code appearance chosen at creation time.
-- NULL means "default style" so QR codes created before this migration keep working.
-- The object shape is validated server-side (Zod) before insert; the database only
-- guarantees a JSON object of bounded size (an optional logo is stored downscaled).

alter table public.qr_codes add column style jsonb;

alter table public.qr_codes
  add constraint qr_codes_style_object check (
    style is null
    or (jsonb_typeof(style) = 'object' and pg_column_size(style) <= 262144)
  );

-- Owners set the style on creation and may explicitly save a new appearance later.
-- Slug and ownership stay immutable; RLS still limits both to the owner's rows.
grant insert (style) on public.qr_codes to authenticated;
grant update (style) on public.qr_codes to authenticated;
