-- FNAF: NIGHTMARE worldwide leaderboard and private cloud saves.
-- Apply once with: supabase db push
-- Or paste this complete file into the Supabase SQL Editor.

begin;

create table if not exists public.fnaf_leaderboard (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  wins integer not null default 0,
  nights_completed integer not null default 0,
  total_playtime bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.fnaf_leaderboard add column if not exists display_name text;
alter table public.fnaf_leaderboard add column if not exists wins integer not null default 0;
alter table public.fnaf_leaderboard add column if not exists nights_completed integer not null default 0;
alter table public.fnaf_leaderboard add column if not exists total_playtime bigint not null default 0;
alter table public.fnaf_leaderboard add column if not exists updated_at timestamptz not null default now();
alter table public.fnaf_leaderboard alter column display_name set not null;
alter table public.fnaf_leaderboard enable row level security;

-- Remove legacy/unknown policies so only the public read policy remains.
do $$
declare p record;
begin
  for p in select policyname from pg_policies
    where schemaname = 'public' and tablename = 'fnaf_leaderboard'
  loop
    execute format('drop policy %I on public.fnaf_leaderboard', p.policyname);
  end loop;
end;
$$;

create policy "Global leaderboard is readable"
  on public.fnaf_leaderboard
  for select to anon, authenticated
  using (true);

-- Public visitors can read the rankings but cannot insert or edit score rows.
revoke all on table public.fnaf_leaderboard from public, anon, authenticated;
grant select on table public.fnaf_leaderboard to anon, authenticated;

-- Remove legacy Guest-labelled entries from earlier leaderboard versions.
delete from public.fnaf_leaderboard where lower(btrim(display_name)) = 'guest';

create table if not exists public.fnaf_player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  save_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.fnaf_player_saves add column if not exists save_data jsonb not null default '{}'::jsonb;
alter table public.fnaf_player_saves add column if not exists updated_at timestamptz not null default now();
alter table public.fnaf_player_saves enable row level security;

-- Remove legacy/unknown policies so a player can only access their own save.
do $$
declare p record;
begin
  for p in select policyname from pg_policies
    where schemaname = 'public' and tablename = 'fnaf_player_saves'
  loop
    execute format('drop policy %I on public.fnaf_player_saves', p.policyname);
  end loop;
end;
$$;

create policy "Player saves are private"
  on public.fnaf_player_saves
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Players can create their own save"
  on public.fnaf_player_saves
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Players can update their own save"
  on public.fnaf_player_saves
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.fnaf_player_saves from public, anon, authenticated;
grant select, insert, update on table public.fnaf_player_saves to authenticated;
grant usage on schema public to anon, authenticated;

-- The client cannot write leaderboard rows directly. This function derives the
-- row owner from the authenticated JWT and only updates that player's row.
create or replace function public.submit_fnaf_score(
  p_display_name text,
  p_wins integer,
  p_nights_completed integer,
  p_total_playtime bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
begin
  if v_user_id is null then
    raise exception 'Sign in to submit a global score.' using errcode = '42501';
  end if;
  if v_name = '' or char_length(v_name) > 32 then
    raise exception 'Display name must contain between 1 and 32 characters.' using errcode = '22023';
  end if;
  if lower(v_name) = 'guest' then
    raise exception 'Guest accounts are not included in the leaderboard.' using errcode = '22023';
  end if;
  if p_wins is null or p_wins < 0 or p_wins > 1000000
     or p_nights_completed is null or p_nights_completed < 0 or p_nights_completed > 1000000
     or p_total_playtime is null or p_total_playtime < 0 or p_total_playtime > 315360000 then
    raise exception 'Invalid leaderboard totals.' using errcode = '22023';
  end if;

  insert into public.fnaf_leaderboard
    (user_id, display_name, wins, nights_completed, total_playtime, updated_at)
  values
    (v_user_id, v_name, p_wins, p_nights_completed, p_total_playtime, now())
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    wins = greatest(public.fnaf_leaderboard.wins, excluded.wins),
    nights_completed = greatest(public.fnaf_leaderboard.nights_completed, excluded.nights_completed),
    total_playtime = greatest(public.fnaf_leaderboard.total_playtime, excluded.total_playtime),
    updated_at = now();
end;
$function$;

revoke all on function public.submit_fnaf_score(text, integer, integer, bigint) from public;
revoke all on function public.submit_fnaf_score(text, integer, integer, bigint) from anon;
grant execute on function public.submit_fnaf_score(text, integer, integer, bigint) to authenticated;

notify pgrst, 'reload schema';

commit;
