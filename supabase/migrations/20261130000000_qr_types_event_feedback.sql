-- QR types: Dynamic URL (every existing code), Event page and Feedback page.
--
-- A URL code redirects to destination_url (+ UTM). Event and Feedback codes keep their
-- public page content in `content` (validated by the app on every write, shape-checked
-- here) and /r/[slug] sends visitors to the app's public page. The type is fixed at
-- creation; the content can be edited at any time behind the same printed short link.

-- ---------------------------------------------------------------------------
-- qr_codes: type + content
-- ---------------------------------------------------------------------------

alter table public.qr_codes
  add column type text not null default 'url',
  add column content jsonb,
  alter column destination_url drop not null;

alter table public.qr_codes
  add constraint qr_codes_type_check check (type in ('url', 'event', 'feedback')),
  add constraint qr_codes_type_payload check (
    case
      when type = 'url' then destination_url is not null and content is null
      else destination_url is null and content is not null and jsonb_typeof(content) = 'object'
    end
  ),
  add constraint qr_codes_content_size check (content is null or pg_column_size(content) <= 16384);

-- The type is chosen on insert only (no update grant); content is editable by the owner (RLS).
grant insert (type, content) on public.qr_codes to authenticated;
grant update (content) on public.qr_codes to authenticated;

-- ---------------------------------------------------------------------------
-- Public page data for /e/[slug] and /f/[slug] (anonymous visitors)
-- ---------------------------------------------------------------------------

-- Exactly the public fields of one Event or Feedback code; nothing for URL codes.
create function public.get_public_qr_page(p_slug text)
returns table (id uuid, type text, is_active boolean, content jsonb, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.type, q.is_active, q.content, q.updated_at
  from public.qr_codes q
  where q.slug = p_slug and q.type in ('event', 'feedback');
$$;

revoke execute on function public.get_public_qr_page(text) from public;
grant execute on function public.get_public_qr_page(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Feedback responses
-- ---------------------------------------------------------------------------

create table public.qr_feedback_responses (
  id bigint generated always as identity primary key,
  qr_code_id uuid not null references public.qr_codes (id) on delete cascade,
  rating smallint not null,
  comment text,
  -- Generated once per form view by the visitor's browser: a repeated submit of the same
  -- form (double click, retry after a timeout) is stored once.
  submission_key uuid not null,
  created_at timestamptz not null default now(),
  constraint qr_feedback_rating_range check (rating between 1 and 5),
  constraint qr_feedback_comment_length check (
    comment is null or char_length(comment) between 1 and 1000
  ),
  constraint qr_feedback_submission_unique unique (qr_code_id, submission_key)
);

create index qr_feedback_responses_newest_idx
  on public.qr_feedback_responses (qr_code_id, created_at desc, id desc);

alter table public.qr_feedback_responses enable row level security;

-- Owners read their codes' responses; nobody writes directly (see submit_feedback).
revoke all on public.qr_feedback_responses from anon, authenticated;
grant select on public.qr_feedback_responses to authenticated;
grant all on public.qr_feedback_responses to service_role;

create policy "Owners can read feedback of their QR codes"
  on public.qr_feedback_responses for select to authenticated
  using (
    exists (
      select 1 from public.qr_codes q
      where q.id = qr_code_id and q.user_id = (select auth.uid())
    )
  );

-- Anonymous submission. Validates again (the app validates first) and only accepts
-- active Feedback codes. Returns 'ok', 'invalid' or 'not_found'.
create function public.submit_feedback(
  p_slug text,
  p_rating integer,
  p_comment text,
  p_submission_key uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qr_code_id uuid;
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
begin
  if p_rating is null or p_rating not between 1 and 5 or p_submission_key is null then
    return 'invalid';
  end if;
  if v_comment is not null and char_length(v_comment) > 1000 then
    return 'invalid';
  end if;

  select q.id into v_qr_code_id
  from public.qr_codes q
  where q.slug = p_slug and q.type = 'feedback' and q.is_active;
  if v_qr_code_id is null then
    return 'not_found';
  end if;

  insert into public.qr_feedback_responses (qr_code_id, rating, comment, submission_key)
  values (v_qr_code_id, p_rating, v_comment, p_submission_key)
  on conflict (qr_code_id, submission_key) do nothing;
  return 'ok';
end;
$$;

revoke execute on function public.submit_feedback(text, integer, text, uuid) from public;
grant execute on function public.submit_feedback(text, integer, text, uuid) to anon, authenticated;

-- Count and average over all responses of one code (not just a page of them). Runs as
-- the caller: RLS returns another account's responses as nothing (0, null).
create function public.get_feedback_summary(p_qr_code_id uuid)
returns table (response_count bigint, average_rating numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*), round(avg(r.rating)::numeric, 2)
  from public.qr_feedback_responses r
  where r.qr_code_id = p_qr_code_id;
$$;

revoke execute on function public.get_feedback_summary(uuid) from public, anon;
grant execute on function public.get_feedback_summary(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Dashboard list: also return the type (Event/Feedback codes have no destination)
-- ---------------------------------------------------------------------------

drop function if exists public.get_dashboard_qr_codes(uuid);

create function public.get_dashboard_qr_codes(p_campaign_id uuid default null)
returns table (
  id uuid,
  name text,
  type text,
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
  select q.id, q.name, q.type, q.destination_url, q.created_at, q.is_active, q.campaign_id,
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

-- ---------------------------------------------------------------------------
-- Storage: public "event-covers" bucket (cover images on public event pages)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-covers', 'event-covers', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public read happens through the public object URL; writes only in the user's folder.
create policy "Users can upload their own event covers"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'event-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can read their own event covers"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'event-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own event covers"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'event-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
