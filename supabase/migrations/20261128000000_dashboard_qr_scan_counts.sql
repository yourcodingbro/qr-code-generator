-- Dashboard overview: every QR code of the signed-in user with its all-time scan
-- count, ranked in SQL so the row counts, the ranking and the total share one rule.
-- A scan is a human event (is_bot = false), the same rule as get_qr_summary's
-- total_openings. SECURITY INVOKER: RLS on qr_codes and qr_scan_events applies too.

create or replace function public.get_dashboard_qr_codes()
returns table (
  id uuid,
  name text,
  destination_url text,
  created_at timestamptz,
  scan_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select q.id, q.name, q.destination_url, q.created_at, count(e.id) as scan_count
  from public.qr_codes q
  left join public.qr_scan_events e
    on e.qr_code_id = q.id and e.is_bot = false
  where q.user_id = (select auth.uid())
  group by q.id
  order by scan_count desc, q.created_at desc, q.id;
$$;

revoke execute on function public.get_dashboard_qr_codes() from public, anon;
grant execute on function public.get_dashboard_qr_codes() to authenticated;
