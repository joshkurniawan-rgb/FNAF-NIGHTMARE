# FNAF: NIGHTMARE — Worldwide leaderboards

The leaderboard uses the shared Supabase project configured in `index.html`:

- Project: `frfiosimzgvgifjgwuds`
- Rankings: most Night 6 wins, most standard nights completed, and total visible-page playtime.
- The top 10 is global. Signed-in players also see their own worldwide rank, even when they are outside the top 10.
- Rankings refresh automatically every 30 seconds and can be refreshed manually.
- Signed-out visitors and Guest players can read the public rankings, but Guest identities are never saved to the leaderboard, uploaded, shown in the player rows, or included in rank counts. Only signed-in accounts can submit scores.

## One-time database setup

The migration is:

`supabase/migrations/20261229000100_worldwide_leaderboards.sql`

Apply it to the same Supabase project used by the game. Either:

1. Open the project's SQL Editor: https://supabase.com/dashboard/project/frfiosimzgvgifjgwuds/sql/new
2. Copy the complete migration file into a new SQL query and run it once.

Or, from the repository root with the Supabase CLI linked to this project:

```sh
supabase login
supabase link --project-ref frfiosimzgvgifjgwuds
supabase db push
```

The migration is safe to rerun. It preserves existing leaderboard/player-save rows, removes the old direct leaderboard write policies, grants public read-only access to the rankings, and adds the authenticated `submit_fnaf_score` database function. Player saves remain private to their owning account.

The game itself does not need a service-role key. The publishable key in the browser is intended for client use; the database enforces who may read and write each table.

## Important scoring note

The database function binds each submission to the signed-in account and prevents one player from directly writing another player's row. It also prevents submitted totals from moving backwards. However, FNAF: NIGHTMARE gameplay and its counters currently run in the browser. This is not a server-authoritative anti-cheat system: a determined player can still manipulate their own client-side progress. Do not treat the scores as verified competition results.

The game only sends standard account totals. Wins are awarded for completing Night 6; nights completed counts standard nights; playtime counts while the game page is visible, including menus, and pauses when the page is hidden. Bonus, Custom Night, and Nightmare Dee Dee's Night completions do not add to standard-night totals.
