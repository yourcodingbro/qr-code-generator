-- Campaigns group QR codes (one campaign per code, optional) and QR codes get
-- optional UTM parameters that are applied to the destination at redirect time.
-- Existing QR codes and scan events are untouched (all new columns are nullable).

-- ---------------------------------------------------------------------------
-- campaigns
-- ---------------------------------------------------------------------------

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  default_destination_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint campaigns_name_length check (char_length(btrim(name)) between 1 and 100),
  constraint campaigns_destination_protocol check (
    default_destination_url is null
    or (default_destination_url ~* '^https?://' and char_length(default_destination_url) <= 2048)
  ),
  -- Target of the composite foreign key below (ties a QR code to its owner's campaign).
  constraint campaigns_id_user_key unique (id, user_id)
);

create index campaigns_user_id_idx on public.campaigns (user_id);

create trigger campaigns_set_updated_at
before update on public.campaigns
for each row execute function public.set_updated_at();

alter table public.campaigns enable row level security;
revoke all on public.campaigns from anon, authenticated;
grant select on public.campaigns to authenticated;
grant insert (user_id, name, default_destination_url) on public.campaigns to authenticated;
grant update (name, default_destination_url) on public.campaigns to authenticated;
grant all on public.campaigns to service_role;

create policy "Owners can read their campaigns"
  on public.campaigns for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners can create their campaigns"
  on public.campaigns for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners can update their campaigns"
  on public.campaigns for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- qr_codes: campaign membership and UTM parameters
-- ---------------------------------------------------------------------------

alter table public.qr_codes
  add column campaign_id uuid,
  add column utm_source text,
  add column utm_medium text,
  add column utm_campaign text,
  add column utm_content text,
  add column utm_term text,
  -- A code can only join a campaign of the same owner. Deleting a campaign only
  -- detaches its codes (their slug, destination and scan history stay).
  add constraint qr_codes_campaign_owner_fkey
    foreign key (campaign_id, user_id) references public.campaigns (id, user_id)
    on delete set null (campaign_id),
  add constraint qr_codes_utm_values check (
    coalesce(char_length(utm_source), 0) <= 200
    and coalesce(char_length(utm_medium), 0) <= 200
    and coalesce(char_length(utm_campaign), 0) <= 200
    and coalesce(char_length(utm_content), 0) <= 200
    and coalesce(char_length(utm_term), 0) <= 200
  );

create index qr_codes_campaign_id_idx on public.qr_codes (campaign_id);

grant insert (campaign_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term)
  on public.qr_codes to authenticated;
grant update (campaign_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term)
  on public.qr_codes to authenticated;

-- ---------------------------------------------------------------------------
-- Ranked QR list, optionally limited to one campaign (same scan rule as before)
-- ---------------------------------------------------------------------------

drop function if exists public.get_dashboard_qr_codes();

create function public.get_dashboard_qr_codes(p_campaign_id uuid default null)
returns table (
  id uuid,
  name text,
  destination_url text,
  created_at timestamptz,
  is_active boolean,
  campaign_id uuid,
  scan_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select q.id, q.name, q.destination_url, q.created_at, q.is_active, q.campaign_id,
    count(e.id) as scan_count
  from public.qr_codes q
  left join public.qr_scan_events e
    on e.qr_code_id = q.id and e.is_bot = false
  where q.user_id = (select auth.uid())
    and (p_campaign_id is null or q.campaign_id = p_campaign_id)
  group by q.id
  order by scan_count desc, q.created_at desc, q.id;
$$;

revoke execute on function public.get_dashboard_qr_codes(uuid) from public, anon;
grant execute on function public.get_dashboard_qr_codes(uuid) to authenticated;

-- Campaign list with per-campaign totals (human scans only).
create function public.get_campaigns_overview()
returns table (
  id uuid,
  name text,
  default_destination_url text,
  created_at timestamptz,
  qr_count bigint,
  scan_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    c.id,
    c.name,
    c.default_destination_url,
    c.created_at,
    (select count(*) from public.qr_codes q where q.campaign_id = c.id) as qr_count,
    (
      select count(*)
      from public.qr_scan_events e
      join public.qr_codes q on q.id = e.qr_code_id
      where q.campaign_id = c.id and e.is_bot = false
    ) as scan_count
  from public.campaigns c
  where c.user_id = (select auth.uid())
  order by c.created_at desc, c.id;
$$;

revoke execute on function public.get_campaigns_overview() from public, anon;
grant execute on function public.get_campaigns_overview() to authenticated;
