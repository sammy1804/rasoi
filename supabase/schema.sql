-- Rasoi sync — Supabase (Postgres) schema.
--
-- The app keeps its full data on each phone (src/data/store.ts) and syncs a
-- household's records through one table. Each record is one entry of the local
-- DB (a food log, a meal, a member…) stored as JSON, last write wins per record.
--
-- Who can see what: every phone signs in anonymously (Supabase Auth →
-- "Allow anonymous sign-ins"). A phone becomes a member of a household by
-- creating it or by entering its 6-character code; row level security lets
-- members, and only members, read and write that household's records.
--
-- Run this whole file once in the project's SQL editor. It is safe to run again.

-- gen_random_uuid() is built into Postgres 13+, no extension needed

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null default auth.uid(),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.records (
  household_id uuid not null references public.households (id) on delete cascade,
  coll text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (household_id, coll, id)
);

create index if not exists records_since on public.records (household_id, updated_at);

-- the server's clock decides the order of changes
create or replace function public.touch_record() returns trigger
language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
for each row execute function public.touch_record();

-- membership check used by the policies (security definer: no recursion through members' own policy)
create or replace function public.is_member(hh uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members m where m.household_id = hh and m.user_id = auth.uid())
$$;

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.records enable row level security;

drop policy if exists "members see their household" on public.households;
create policy "members see their household" on public.households for select to authenticated using (public.is_member(id));

drop policy if exists "members see each other" on public.members;
create policy "members see each other" on public.members for select to authenticated using (public.is_member(household_id));

drop policy if exists "members read records" on public.records;
create policy "members read records" on public.records for select to authenticated using (public.is_member(household_id));
drop policy if exists "members add records" on public.records;
create policy "members add records" on public.records for insert to authenticated with check (public.is_member(household_id));
drop policy if exists "members change records" on public.records;
create policy "members change records" on public.records for update to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
-- no delete policy: deletions are kept as tombstones (deleted = true) so every phone hears about them

-- Put a household on the server with its code; the caller becomes its first member.
create or replace function public.create_household(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hh uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.households (code) values (upper(p_code))
  on conflict (code) do nothing
  returning id into hh;
  if hh is null then raise exception 'code taken' using errcode = 'P0001'; end if;
  insert into public.members (household_id, user_id) values (hh, auth.uid());
  return hh;
end $$;

-- Join a household with its code (safe to call again). Returns null if there is no such code.
create or replace function public.join_household(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hh uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into hh from public.households where code = upper(trim(p_code));
  if hh is null then return null; end if;
  insert into public.members (household_id, user_id) values (hh, auth.uid()) on conflict do nothing;
  return hh;
end $$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.join_household(text) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.join_household(text) to authenticated;

grant select on public.households, public.members to authenticated;
grant select, insert, update on public.records to authenticated;

-- live updates to the other phone
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'records') then
    alter publication supabase_realtime add table public.records;
  end if;
end $$;
