-- Initial schema: dynamic QR codes, anonymous visitors and scan events.
-- All timestamps are timestamptz (stored in UTC). Analytics group by Europe/Budapest.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- qr_codes
-- ---------------------------------------------------------------------------

create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  slug text not null,
  destination_url text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint qr_codes_name_length check (char_length(btrim(name)) between 1 and 100),
  constraint qr_codes_slug_format check (char_length(slug) = 10 and slug ~ '^[A-Za-z0-9]{10}$'),
  constraint qr_codes_destination_protocol check (destination_url ~* '^https?://'),
  constraint qr_codes_destination_length check (char_length(destination_url) <= 2048)
);

create unique index qr_codes_slug_key on public.qr_codes (slug);
create index qr_codes_user_id_idx on public.qr_codes (user_id);

create trigger qr_codes_set_updated_at
before update on public.qr_codes
for each row execute function public.set_updated_at();

-- The slug is the permanent printed identity of a QR code; it must never change.
create or replace function public.prevent_qr_slug_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.slug is distinct from old.slug then
    raise exception 'qr_codes.slug is immutable' using errcode = '23514';
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'qr_codes.user_id is immutable' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger qr_codes_prevent_slug_change
before update on public.qr_codes
for each row execute function public.prevent_qr_slug_change();

-- ---------------------------------------------------------------------------
-- qr_visitors: anonymous human browser identities (no metadata by design)
-- ---------------------------------------------------------------------------

create table public.qr_visitors (
  id uuid primary key default gen_random_uuid(),
  visitor_hash text not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  -- Denormalized: total valid human openings across ALL QR codes.
  scan_count bigint not null default 0,
  constraint qr_visitors_scan_count_non_negative check (scan_count >= 0)
);

create unique index qr_visitors_visitor_hash_key on public.qr_visitors (visitor_hash);

-- ---------------------------------------------------------------------------
-- qr_scan_events: complete historical record, including bots
-- ---------------------------------------------------------------------------

create table public.qr_scan_events (
  id bigint generated always as identity primary key,
  qr_code_id uuid not null references public.qr_codes (id) on delete cascade,
  visitor_id uuid references public.qr_visitors (id),
  scanned_at timestamptz not null default now(),
  country_code text,
  region text,
  city text,
  browser text,
  operating_system text,
  device_type text,
  is_bot boolean not null default false,
  constraint qr_scan_events_bot_visitor_consistency check (
    (is_bot = false and visitor_id is not null)
    or (is_bot = true and visitor_id is null)
  )
);

create index qr_scan_events_qr_code_scanned_at_idx on public.qr_scan_events (qr_code_id, scanned_at desc);
create index qr_scan_events_visitor_scanned_at_idx on public.qr_scan_events (visitor_id, scanned_at desc);
create index qr_scan_events_qr_code_visitor_idx on public.qr_scan_events (qr_code_id, visitor_id);
create index qr_scan_events_is_bot_idx on public.qr_scan_events (is_bot);
-- Supports "first human event per (QR code, visitor)" and all human-only aggregations.
create index qr_scan_events_human_first_event_idx
  on public.qr_scan_events (qr_code_id, visitor_id, scanned_at)
  where is_bot = false;

-- ---------------------------------------------------------------------------
-- Privileges and Row Level Security
-- ---------------------------------------------------------------------------

alter table public.qr_codes enable row level security;
alter table public.qr_visitors enable row level security;
alter table public.qr_scan_events enable row level security;

-- Supabase grants broad default privileges; tighten them explicitly.
revoke all on public.qr_codes from anon, authenticated;
revoke all on public.qr_visitors from anon, authenticated;
revoke all on public.qr_scan_events from anon, authenticated;

grant select on public.qr_codes to authenticated;
grant insert (user_id, name, slug, destination_url, is_active) on public.qr_codes to authenticated;
-- Only these columns are user-editable; slug and ownership are fixed.
grant update (name, destination_url, is_active) on public.qr_codes to authenticated;

grant select on public.qr_scan_events to authenticated;
-- qr_visitors: no direct access for anon/authenticated. scan_count is global across
-- all owners' QR codes, so exposing it would leak cross-account information.

grant all on public.qr_codes, public.qr_visitors, public.qr_scan_events to service_role;

create policy "Owners can read their QR codes"
  on public.qr_codes for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners can create their QR codes"
  on public.qr_codes for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners can update their QR codes"
  on public.qr_codes for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Owners can read scan events of their QR codes"
  on public.qr_scan_events for select to authenticated
  using (
    exists (
      select 1 from public.qr_codes q
      where q.id = qr_scan_events.qr_code_id
        and q.user_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- Recording functions (called only by the trusted server with service_role)
-- SECURITY INVOKER: service_role already bypasses RLS, so definer rights are not needed.
-- ---------------------------------------------------------------------------

create or replace function public.record_human_scan(
  p_qr_code_id uuid,
  p_visitor_hash text,
  p_scanned_at timestamptz default now(),
  p_country_code text default null,
  p_region text default null,
  p_city text default null,
  p_browser text default null,
  p_operating_system text default null,
  p_device_type text default null
)
returns table (event_id bigint, visitor_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_visitor_id uuid;
  v_event_id bigint;
begin
  if p_visitor_hash is null or char_length(p_visitor_hash) < 32 then
    raise exception 'invalid visitor hash' using errcode = '22023';
  end if;

  -- Atomic upsert: the unique index serializes concurrent requests for the same
  -- hash, so no duplicate visitors are created and no increment is lost.
  insert into public.qr_visitors as v (visitor_hash, first_seen_at, last_seen_at, scan_count)
  values (p_visitor_hash, p_scanned_at, p_scanned_at, 1)
  on conflict (visitor_hash) do update
    set last_seen_at = greatest(v.last_seen_at, excluded.last_seen_at),
        scan_count = v.scan_count + 1
  returning v.id into v_visitor_id;

  insert into public.qr_scan_events (
    qr_code_id, visitor_id, scanned_at, country_code, region, city,
    browser, operating_system, device_type, is_bot
  )
  values (
    p_qr_code_id, v_visitor_id, p_scanned_at, p_country_code, p_region, p_city,
    p_browser, p_operating_system, p_device_type, false
  )
  returning id into v_event_id;

  return query select v_event_id, v_visitor_id;
end;
$$;

create or replace function public.record_bot_scan(
  p_qr_code_id uuid,
  p_scanned_at timestamptz default now(),
  p_country_code text default null,
  p_region text default null,
  p_city text default null,
  p_browser text default null,
  p_operating_system text default null,
  p_device_type text default null
)
returns bigint
language sql
security invoker
set search_path = ''
as $$
  insert into public.qr_scan_events (
    qr_code_id, visitor_id, scanned_at, country_code, region, city,
    browser, operating_system, device_type, is_bot
  )
  values (
    p_qr_code_id, null, p_scanned_at, p_country_code, p_region, p_city,
    p_browser, p_operating_system, p_device_type, true
  )
  returning id;
$$;

revoke execute on function public.record_human_scan(uuid, text, timestamptz, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.record_bot_scan(uuid, timestamptz, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_human_scan(uuid, text, timestamptz, text, text, text, text, text, text) to service_role;
grant execute on function public.record_bot_scan(uuid, timestamptz, text, text, text, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Analytics functions (human events only, owner-checked, SECURITY INVOKER)
-- ---------------------------------------------------------------------------

-- Raises when the caller does not own the QR code (RLS also hides it).
create or replace function public.assert_qr_code_owner(p_qr_code_id uuid)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.qr_codes q
    where q.id = p_qr_code_id and q.user_id = auth.uid()
  ) then
    raise exception 'qr code not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Opaque per-QR-code visitor key: never reveals visitor_id or visitor_hash.
create or replace function public.qr_visitor_key(p_qr_code_id uuid, p_visitor_id uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select md5(p_qr_code_id::text || ':' || p_visitor_id::text);
$$;

create or replace function public.get_qr_summary(p_qr_code_id uuid)
returns table (
  total_openings bigint,
  unique_visitors bigint,
  today_unique_visitors bigint,
  returning_visitors bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Europe/Budapest')::date;
begin
  perform public.assert_qr_code_owner(p_qr_code_id);

  return query
  with per_visitor as (
    select
      e.visitor_id,
      count(*) as openings,
      bool_or((e.scanned_at at time zone 'Europe/Budapest')::date = v_today) as seen_today
    from public.qr_scan_events e
    where e.qr_code_id = p_qr_code_id
      and e.is_bot = false
    group by e.visitor_id
  )
  select
    coalesce(sum(pv.openings), 0)::bigint,
    count(*)::bigint,
    count(*) filter (where pv.seen_today)::bigint,
    count(*) filter (where pv.openings > 1)::bigint
  from per_visitor pv;
end;
$$;

-- p_metric: 'daily_unique' (distinct visitors per day) or 'new' (first opening of this QR code).
-- p_days: 7 or 30; the range is today plus the previous (p_days - 1) Europe/Budapest dates.
create or replace function public.get_qr_daily_series(
  p_qr_code_id uuid,
  p_days integer,
  p_metric text
)
returns table (day date, value bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Europe/Budapest')::date;
  v_start date;
begin
  perform public.assert_qr_code_owner(p_qr_code_id);

  if p_days not in (7, 30) then
    raise exception 'invalid range' using errcode = '22023';
  end if;
  if p_metric not in ('daily_unique', 'new') then
    raise exception 'invalid metric' using errcode = '22023';
  end if;

  v_start := v_today - (p_days - 1);

  if p_metric = 'daily_unique' then
    return query
    with counts as (
      select (e.scanned_at at time zone 'Europe/Budapest')::date as d,
             count(distinct e.visitor_id) as c
      from public.qr_scan_events e
      where e.qr_code_id = p_qr_code_id
        and e.is_bot = false
        -- Coarse UTC prefilter (+/- 1 day) keeps the index usable; exact bucketing below.
        and e.scanned_at >= (v_start - 1)::timestamptz
      group by 1
    )
    select g.d::date, coalesce(c.c, 0)::bigint
    from generate_series(v_start, v_today, interval '1 day') as g(d)
    left join counts c on c.d = g.d::date
    order by 1;
  else
    return query
    with first_openings as (
      select e.visitor_id, min(e.scanned_at) as first_at
      from public.qr_scan_events e
      where e.qr_code_id = p_qr_code_id
        and e.is_bot = false
      group by e.visitor_id
    ),
    counts as (
      select (f.first_at at time zone 'Europe/Budapest')::date as d, count(*) as c
      from first_openings f
      group by 1
    )
    select g.d::date, coalesce(c.c, 0)::bigint
    from generate_series(v_start, v_today, interval '1 day') as g(d)
    left join counts c on c.d = g.d::date
    order by 1;
  end if;
end;
$$;

create or replace function public.get_qr_visitors(
  p_qr_code_id uuid,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  visitor_key text,
  opening_count bigint,
  first_opened_at timestamptz,
  last_opened_at timestamptz,
  device_type text,
  operating_system text,
  country_code text,
  total_count bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  perform public.assert_qr_code_owner(p_qr_code_id);

  if p_limit < 1 or p_limit > 100 or p_offset < 0 then
    raise exception 'invalid pagination' using errcode = '22023';
  end if;

  return query
  with stats as (
    select e.visitor_id,
           count(*) as openings,
           min(e.scanned_at) as first_at,
           max(e.scanned_at) as last_at
    from public.qr_scan_events e
    where e.qr_code_id = p_qr_code_id
      and e.is_bot = false
    group by e.visitor_id
  ),
  latest as (
    select distinct on (e.visitor_id)
           e.visitor_id, e.device_type, e.operating_system, e.country_code
    from public.qr_scan_events e
    where e.qr_code_id = p_qr_code_id
      and e.is_bot = false
    order by e.visitor_id, e.scanned_at desc, e.id desc
  )
  select public.qr_visitor_key(p_qr_code_id, s.visitor_id),
         s.openings,
         s.first_at,
         s.last_at,
         l.device_type,
         l.operating_system,
         l.country_code,
         count(*) over ()
  from stats s
  join latest l on l.visitor_id = s.visitor_id
  order by s.last_at desc, s.visitor_id
  limit p_limit offset p_offset;
end;
$$;

create or replace function public.get_qr_visitor_history(
  p_qr_code_id uuid,
  p_visitor_key text,
  p_limit integer default 200
)
returns table (
  scanned_at timestamptz,
  country_code text,
  region text,
  city text,
  browser text,
  operating_system text,
  device_type text
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  perform public.assert_qr_code_owner(p_qr_code_id);

  if p_visitor_key !~ '^[a-f0-9]{32}$' then
    raise exception 'invalid visitor key' using errcode = '22023';
  end if;

  return query
  select e.scanned_at, e.country_code, e.region, e.city,
         e.browser, e.operating_system, e.device_type
  from public.qr_scan_events e
  where e.qr_code_id = p_qr_code_id
    and e.is_bot = false
    and public.qr_visitor_key(p_qr_code_id, e.visitor_id) = p_visitor_key
  order by e.scanned_at desc, e.id desc
  limit least(greatest(p_limit, 1), 500);
end;
$$;

revoke execute on function public.assert_qr_code_owner(uuid) from public, anon;
revoke execute on function public.get_qr_summary(uuid) from public, anon;
revoke execute on function public.get_qr_daily_series(uuid, integer, text) from public, anon;
revoke execute on function public.get_qr_visitors(uuid, integer, integer) from public, anon;
revoke execute on function public.get_qr_visitor_history(uuid, text, integer) from public, anon;
grant execute on function public.assert_qr_code_owner(uuid) to authenticated;
grant execute on function public.get_qr_summary(uuid) to authenticated;
grant execute on function public.get_qr_daily_series(uuid, integer, text) to authenticated;
grant execute on function public.get_qr_visitors(uuid, integer, integer) to authenticated;
grant execute on function public.get_qr_visitor_history(uuid, text, integer) to authenticated;
