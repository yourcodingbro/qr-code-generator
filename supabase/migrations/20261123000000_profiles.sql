-- User profiles (application data only) and private, user-scoped avatar storage.
-- Passwords, OAuth tokens and other auth data stay in auth.* and are never copied.

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text,
  last_name text,
  -- upload: storage object path "<id>/avatar-<n>.<ext>" in the private avatars bucket
  -- provider: the identity provider's https image URL (e.g. Google)
  -- preset: avatar_url is null and preset_avatar_id selects one of 16 local presets
  avatar_url text,
  avatar_type text,
  preset_avatar_id smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_first_name_length
    check (first_name is null or char_length(btrim(first_name)) between 1 and 50),
  constraint profiles_last_name_length
    check (last_name is null or char_length(btrim(last_name)) between 1 and 50),
  constraint profiles_avatar_type_values
    check (avatar_type is null or avatar_type in ('provider', 'upload', 'preset')),
  constraint profiles_preset_range
    check (preset_avatar_id is null or preset_avatar_id between 1 and 16),
  constraint profiles_avatar_url_length
    check (avatar_url is null or char_length(avatar_url) <= 2048),
  constraint profiles_avatar_consistency check (
    (avatar_type is null and avatar_url is null)
    or (avatar_type = 'preset' and preset_avatar_id is not null and avatar_url is null)
    or (avatar_type = 'provider' and avatar_url ~* '^https://')
    or (
      avatar_type = 'upload'
      and avatar_url ~ ('^' || id::text || '/avatar-[0-9]{1,20}\.(jpg|png|webp)$')
    )
  )
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Derives initial profile values from Supabase auth metadata. Google returns
-- full_name/name/picture/avatar_url; given_name/family_name are used when present.
create or replace function public.profile_seed(meta jsonb, app_meta jsonb)
returns table (first_name text, last_name text, avatar_type text, avatar_url text)
language sql
immutable
set search_path = ''
as $$
  with m as (
    select
      nullif(btrim(coalesce(meta ->> 'given_name', '')), '') as given,
      nullif(btrim(coalesce(meta ->> 'family_name', '')), '') as family,
      nullif(btrim(coalesce(meta ->> 'full_name', meta ->> 'name', '')), '') as full_name,
      nullif(btrim(coalesce(meta ->> 'avatar_url', meta ->> 'picture', '')), '') as picture,
      coalesce(app_meta ->> 'provider', 'email') <> 'email' as is_provider
  ),
  n as (
    select
      coalesce(m.given, split_part(m.full_name, ' ', 1)) as first_raw,
      coalesce(
        m.family,
        nullif(btrim(substr(m.full_name, char_length(split_part(m.full_name, ' ', 1)) + 1)), '')
      ) as last_raw,
      m.picture,
      m.is_provider
    from m
  )
  select
    nullif(left(btrim(coalesce(n.first_raw, '')), 50), ''),
    nullif(left(btrim(coalesce(n.last_raw, '')), 50), ''),
    case when n.is_provider and n.picture ~* '^https://' and char_length(n.picture) <= 2048
      then 'provider' end,
    case when n.is_provider and n.picture ~* '^https://' and char_length(n.picture) <= 2048
      then n.picture end
  from n;
$$;

-- Runs as the auth service when a user signs up (email or OAuth). SECURITY DEFINER
-- is required because the inserting role (supabase_auth_admin) has no rights on
-- public.profiles. search_path is empty and every object is schema-qualified.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, first_name, last_name, avatar_type, avatar_url)
  select new.id, s.first_name, s.last_name, s.avatar_type, s.avatar_url
  from public.profile_seed(new.raw_user_meta_data, new.raw_app_meta_data) s
  on conflict (id) do nothing; -- never overwrite user-edited data
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Users may only point avatar_url at their own uploads (enforced by the check
-- constraint) or at their own provider image from auth metadata.
-- SECURITY DEFINER to read auth.users; only compares the caller's own row.
create or replace function public.guard_profile_avatar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'profiles.id is immutable' using errcode = '23514';
  end if;
  if new.avatar_type = 'provider' and new.avatar_url is distinct from old.avatar_url then
    if not exists (
      select 1 from auth.users u
      where u.id = new.id
        and new.avatar_url in (
          u.raw_user_meta_data ->> 'avatar_url',
          u.raw_user_meta_data ->> 'picture'
        )
    ) then
      raise exception 'provider avatar must come from the identity provider' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_avatar
before update on public.profiles
for each row execute function public.guard_profile_avatar();

revoke execute on function public.profile_seed(jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_profile_avatar() from public, anon, authenticated;

-- Backfill existing users (idempotent: existing profiles are left untouched).
insert into public.profiles (id, first_name, last_name, avatar_type, avatar_url)
select u.id, s.first_name, s.last_name, s.avatar_type, s.avatar_url
from auth.users u
cross join lateral public.profile_seed(u.raw_user_meta_data, u.raw_app_meta_data) s
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Privileges and RLS
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- Rows are created by the trigger; users can edit only these columns.
grant update (first_name, last_name, avatar_url, avatar_type, preset_avatar_id)
  on public.profiles to authenticated;
grant all on public.profiles to service_role;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage: private "avatars" bucket, one folder per user
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Users can read their own avatars"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can upload their own avatars"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can update their own avatars"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can delete their own avatars"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
