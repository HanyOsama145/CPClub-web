-- ════════════════════════════════════════════════════════════════════════
--  PvP duels — schema
--  Codeforces-only v1. Live head-to-head: host sets rating range / #problems /
--  #players, invites people, everyone lobbies, 30s countdown, then a timed
--  match. Standings judged ICPC-style (solved desc, then penalty) by polling CF.
-- ════════════════════════════════════════════════════════════════════════

-- ── Matches ──────────────────────────────────────────────────────────────
create table if not exists public.pvp_matches (
  id            uuid primary key default gen_random_uuid(),
  host_id       uuid not null references public.students(id) on delete cascade,
  status        text not null default 'lobby'
                  check (status in ('lobby','countdown','running','finished','cancelled')),
  rating_min    int  not null check (rating_min >= 800  and rating_min <= 3500),
  rating_max    int  not null check (rating_max >= 800  and rating_max <= 3500),
  num_problems  int  not null check (num_problems between 1 and 10),
  max_players   int  not null check (max_players between 2 and 20),
  duration_min  int  not null check (duration_min between 5 and 180),
  -- Problems are chosen at start (filtered to unsolved-by-all joined players):
  --   [{ "contestId": 4, "index": "A", "rating": 800, "name": "Watermelon" }, ...]
  problems      jsonb not null default '[]'::jsonb,
  starts_at     timestamptz,   -- when the countdown ends and the match begins
  ends_at       timestamptz,   -- starts_at + duration_min
  winner_id     uuid references public.students(id) on delete set null,
  last_synced_at timestamptz,  -- throttles CF polling from many clients
  created_at    timestamptz not null default now(),
  constraint pvp_rating_order check (rating_max >= rating_min)
);

-- ── Participants (also carries the invite state + live standings) ─────────
create table if not exists public.pvp_participants (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references public.pvp_matches(id) on delete cascade,
  student_id   uuid not null references public.students(id) on delete cascade,
  status       text not null default 'invited'
                 check (status in ('invited','joined','declined','left')),
  solved_count int not null default 0,
  penalty      int not null default 0,
  -- per-problem progress: { "4A": { "ac_at": "...", "wrong": 2 }, ... }
  progress     jsonb not null default '{}'::jsonb,
  place        int,               -- final rank, set on finish (1 = winner)
  joined_at    timestamptz,
  created_at   timestamptz not null default now(),
  unique (match_id, student_id)
);

create index if not exists pvp_participants_match_idx  on public.pvp_participants(match_id);
create index if not exists pvp_participants_student_idx on public.pvp_participants(student_id);
create index if not exists pvp_matches_status_idx       on public.pvp_matches(status);

-- ── Lifetime PvP stats on the student ────────────────────────────────────
alter table public.students add column if not exists pvp_points int not null default 0;
alter table public.students add column if not exists pvp_wins   int not null default 0;
alter table public.students add column if not exists pvp_played int not null default 0;

-- ════════════════════════════════════════════════════════════════════════
--  RLS — clients may READ matches/participants they're part of. All mutations
--  that affect fairness (standings, winner, points) happen through the API
--  with the service-role key, which bypasses RLS.
-- ════════════════════════════════════════════════════════════════════════
alter table public.pvp_matches      enable row level security;
alter table public.pvp_participants enable row level security;

-- A student can see a match if they host it or are a participant in it.
drop policy if exists pvp_matches_read on public.pvp_matches;
create policy pvp_matches_read on public.pvp_matches
  for select using (
    host_id = auth.uid()
    or exists (
      select 1 from public.pvp_participants p
      where p.match_id = pvp_matches.id and p.student_id = auth.uid()
    )
  );

-- A student reads only their OWN participant rows directly (everyone else's
-- standings come from the service-role sync route). Keeping this self-contained
-- avoids RLS mutual-recursion with the pvp_matches policy above.
drop policy if exists pvp_participants_read on public.pvp_participants;
create policy pvp_participants_read on public.pvp_participants
  for select using (student_id = auth.uid());

-- Note: no INSERT/UPDATE/DELETE policies on purpose — writes go through the
-- service-role API routes, which enforce the game rules. (Add a narrow
-- "respond to my own invite" policy later if we want direct client writes.)

-- Role grants (Supabase's default privileges don't always fire for tables
-- created via migration, so grant them explicitly). RLS above still gates which
-- ROWS anon/authenticated can touch; service_role bypasses RLS.
grant all on table public.pvp_matches      to service_role;
grant all on table public.pvp_participants to service_role;
grant select, insert, update, delete on table public.pvp_matches      to authenticated;
grant select, insert, update, delete on table public.pvp_participants to authenticated;
grant select on table public.pvp_matches      to anon;
grant select on table public.pvp_participants to anon;

-- Players must NOT read the problem set directly (they could peek during the
-- countdown and pre-solve). The service-role sync route hands problems out only
-- once the clock is live. service_role keeps full access via its table grant.
revoke select (problems) on table public.pvp_matches from authenticated, anon;

-- NOTE: pvp_wins / pvp_points / pvp_played / season_points are frozen for
-- self-edits by the enforce_student_immutability() trigger on `students`
-- (only the service role / admins may change them).
