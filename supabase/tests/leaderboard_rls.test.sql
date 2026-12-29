begin;

select plan(9);

select ok(
  to_regclass('public.fnaf_leaderboard') is not null,
  'global leaderboard table exists'
);

select ok(
  (select c.relrowsecurity from pg_class c where c.oid = 'public.fnaf_leaderboard'::regclass),
  'row level security is enabled on leaderboard'
);

select ok(
  has_table_privilege('anon', 'public.fnaf_leaderboard', 'SELECT'),
  'unauthenticated visitors can read global rankings'
);

select ok(
  has_table_privilege('authenticated', 'public.fnaf_leaderboard', 'SELECT'),
  'signed-in players can read global rankings'
);

select ok(
  not has_table_privilege('anon', 'public.fnaf_leaderboard', 'INSERT'),
  'unauthenticated visitors cannot insert score rows'
);

select ok(
  not has_table_privilege('authenticated', 'public.fnaf_leaderboard', 'UPDATE'),
  'signed-in clients cannot directly edit score rows'
);

select ok(
  has_function_privilege('authenticated', 'public.submit_fnaf_score(text,integer,integer,bigint)', 'EXECUTE'),
  'signed-in players can submit their own score through the RPC'
);

select ok(
  not has_function_privilege('anon', 'public.submit_fnaf_score(text,integer,integer,bigint)', 'EXECUTE'),
  'unauthenticated visitors cannot submit scores'
);

select ok(
  has_table_privilege('authenticated', 'public.fnaf_player_saves', 'UPDATE'),
  'signed-in players can update their own save table rows (subject to RLS)'
);

select * from finish();
rollback;
