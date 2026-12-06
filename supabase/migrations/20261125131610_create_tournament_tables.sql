/*
# Create Tournament Tables: tournaments, registrations, matches, match_results, notifications

## Overview
This migration creates the tournament management schema for Gaming Arena Phase 1.

## Tables Created

### tournaments
- `id` (uuid PK)
- `organizer_id` (uuid FK profiles) — who created/owns the tournament
- `game_id` (uuid FK games)
- `title`, `description` (text)
- `banner_url` (text) — tournament banner image
- `format` (text) — 'single_elimination' | 'double_elimination' | 'round_robin'
- `status` (text) — 'draft' | 'upcoming' | 'registration_open' | 'ongoing' | 'completed' | 'cancelled'
- `max_participants` (int)
- `entry_fee` (numeric, default 0) — in GHS
- `prize_info` (text) — prize pool description
- `rules` (text)
- `requirements` (text) — entry requirements
- `reg_opens_at`, `reg_closes_at`, `starts_at` (timestamptz)
- `is_published` (boolean, default false)
- `created_at`, `updated_at`

### tournament_registrations
- `id` (uuid PK)
- `tournament_id` (uuid FK tournaments)
- `player_id` (uuid FK profiles)
- `display_name`, `gamer_tag`, `game_specific_id` (text) — registration-specific info
- `contact_number` (text) — private, only visible to organizers
- `status` (text) — 'pending' | 'approved' | 'rejected' | 'withdrawn'
- `registered_at`, `reviewed_at`, `reviewed_by` (uuid FK profiles)
- Unique constraint on (tournament_id, player_id) prevents duplicates

### matches
- `id` (uuid PK)
- `tournament_id` (uuid FK tournaments)
- `round` (int) — round number
- `player_a_id`, `player_b_id` (uuid FK profiles, nullable for byes)
- `scheduled_at` (timestamptz)
- `status` (text) — 'scheduled' | 'awaiting_players' | 'in_progress' | 'awaiting_result' | 'completed'
- `instructions` (text)
- `created_at`, `updated_at`

### match_results
- `id` (uuid PK)
- `match_id` (uuid FK matches, unique)
- `player_a_score`, `player_b_score` (int)
- `winner_id` (uuid FK profiles, nullable)
- `submitted_by` (uuid FK profiles)
- `submitted_at`, `verified_at`, `verified_by` (uuid FK profiles)
- `verification_status` (text) — 'pending' | 'confirmed' | 'disputed' | 'approved' | 'rejected'

### notifications
- `id` (uuid PK)
- `user_id` (uuid FK profiles) — recipient
- `type` (text) — notification type
- `title`, `message` (text)
- `data` (jsonb) — additional payload
- `is_read` (boolean, default false)
- `created_at`

## Security
- RLS enabled on all tables
- tournaments: public SELECT on published; organizers manage own; admins manage all
- registrations: players see/manage own; organizers see all for their tournaments
- matches: players see matches they're in; organizers manage matches for their tournaments
- match_results: organizers can submit/verify for their tournaments; players can read results of their matches
- notifications: users see/manage only their own
- All organizer checks use is_organizer() SECURITY DEFINER function
*/

-- ============================================================
-- tournaments table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.tournaments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text,
  banner_url text,
  format text NOT NULL DEFAULT 'single_elimination',
  status text NOT NULL DEFAULT 'draft',
  max_participants int NOT NULL DEFAULT 16,
  entry_fee numeric(10,2) NOT NULL DEFAULT 0,
  prize_info text,
  rules text,
  requirements text,
  reg_opens_at timestamptz,
  reg_closes_at timestamptz,
  starts_at timestamptz,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tournaments_status ON public.tournaments(status);
CREATE INDEX IF NOT EXISTS idx_tournaments_game ON public.tournaments(game_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_organizer ON public.tournaments(organizer_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_published ON public.tournaments(is_published);

ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.tournaments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tournaments TO authenticated;

-- SELECT: published tournaments are public; unpublished visible to organizer/admin
DROP POLICY IF EXISTS "tournaments_select" ON public.tournaments;
CREATE POLICY "tournaments_select"
ON public.tournaments FOR SELECT
TO anon, authenticated
USING (
  is_published = true
  OR organizer_id = auth.uid()
  OR public.is_organizer(auth.uid())
);

-- INSERT: only organizers
DROP POLICY IF EXISTS "tournaments_insert_organizers" ON public.tournaments;
CREATE POLICY "tournaments_insert_organizers"
ON public.tournaments FOR INSERT
TO authenticated
WITH CHECK (public.is_organizer(auth.uid()));

-- UPDATE: organizer who owns it, or admin
DROP POLICY IF EXISTS "tournaments_update_owner_or_admin" ON public.tournaments;
CREATE POLICY "tournaments_update_owner_or_admin"
ON public.tournaments FOR UPDATE
TO authenticated
USING (organizer_id = auth.uid() OR public.is_admin(auth.uid()))
WITH CHECK (public.is_organizer(auth.uid()));

-- DELETE: organizer who owns it, or admin
DROP POLICY IF EXISTS "tournaments_delete_owner_or_admin" ON public.tournaments;
CREATE POLICY "tournaments_delete_owner_or_admin"
ON public.tournaments FOR DELETE
TO authenticated
USING (organizer_id = auth.uid() OR public.is_admin(auth.uid()));

-- updated_at trigger
DROP TRIGGER IF EXISTS tournaments_updated_at ON public.tournaments;
CREATE TRIGGER tournaments_updated_at
  BEFORE UPDATE ON public.tournaments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================
-- tournament_registrations table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.tournament_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  gamer_tag text NOT NULL,
  game_specific_id text,
  contact_number text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  registered_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id),
  UNIQUE(tournament_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_registrations_tournament ON public.tournament_registrations(tournament_id);
CREATE INDEX IF NOT EXISTS idx_registrations_player ON public.tournament_registrations(player_id);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON public.tournament_registrations(status);

ALTER TABLE public.tournament_registrations ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tournament_registrations TO authenticated;

-- SELECT: player sees own registrations; organizers see all registrations for their tournaments
DROP POLICY IF EXISTS "registrations_select_own_or_organizer" ON public.tournament_registrations;
CREATE POLICY "registrations_select_own_or_organizer"
ON public.tournament_registrations FOR SELECT
TO authenticated
USING (
  player_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = tournament_registrations.tournament_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

-- INSERT: players can register themselves (duplicate prevented by unique constraint)
DROP POLICY IF EXISTS "registrations_insert_self" ON public.tournament_registrations;
CREATE POLICY "registrations_insert_self"
ON public.tournament_registrations FOR INSERT
TO authenticated
WITH CHECK (player_id = auth.uid());

-- UPDATE: organizers can update status (approve/reject); players can withdraw
DROP POLICY IF EXISTS "registrations_update" ON public.tournament_registrations;
CREATE POLICY "registrations_update"
ON public.tournament_registrations FOR UPDATE
TO authenticated
USING (
  player_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = tournament_registrations.tournament_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
)
WITH CHECK (
  player_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = tournament_registrations.tournament_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

-- DELETE: organizer or admin
DROP POLICY IF EXISTS "registrations_delete_organizer" ON public.tournament_registrations;
CREATE POLICY "registrations_delete_organizer"
ON public.tournament_registrations FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = tournament_registrations.tournament_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

-- ============================================================
-- matches table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  round int NOT NULL DEFAULT 1,
  player_a_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  player_b_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  scheduled_at timestamptz,
  status text NOT NULL DEFAULT 'scheduled',
  instructions text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_matches_tournament ON public.matches(tournament_id);
CREATE INDEX IF NOT EXISTS idx_matches_player_a ON public.matches(player_a_id);
CREATE INDEX IF NOT EXISTS idx_matches_player_b ON public.matches(player_b_id);
CREATE INDEX IF NOT EXISTS idx_matches_status ON public.matches(status);

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.matches TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.matches TO authenticated;

-- SELECT: public can see published tournament matches; players see their own; organizers see all for their tournaments
DROP POLICY IF EXISTS "matches_select" ON public.matches;
CREATE POLICY "matches_select"
ON public.matches FOR SELECT
TO anon, authenticated
USING (
  player_a_id = auth.uid()
  OR player_b_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = matches.tournament_id
    AND (t.is_published = true OR t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

-- INSERT/UPDATE/DELETE: only organizers for their tournaments
DROP POLICY IF EXISTS "matches_insert_organizer" ON public.matches;
CREATE POLICY "matches_insert_organizer"
ON public.matches FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = matches.tournament_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

DROP POLICY IF EXISTS "matches_update_organizer" ON public.matches;
CREATE POLICY "matches_update_organizer"
ON public.matches FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = matches.tournament_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = matches.tournament_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

DROP POLICY IF EXISTS "matches_delete_organizer" ON public.matches;
CREATE POLICY "matches_delete_organizer"
ON public.matches FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = matches.tournament_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

DROP TRIGGER IF EXISTS matches_updated_at ON public.matches;
CREATE TRIGGER matches_updated_at
  BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================
-- match_results table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.match_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL UNIQUE REFERENCES public.matches(id) ON DELETE CASCADE,
  player_a_score int,
  player_b_score int,
  winner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  submitted_by uuid REFERENCES public.profiles(id),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  verified_by uuid REFERENCES public.profiles(id),
  verification_status text NOT NULL DEFAULT 'pending'
);

CREATE INDEX IF NOT EXISTS idx_match_results_match ON public.match_results(match_id);
CREATE INDEX IF NOT EXISTS idx_match_results_winner ON public.match_results(winner_id);

ALTER TABLE public.match_results ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.match_results TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.match_results TO authenticated;

-- SELECT: players in the match or organizers of the tournament
DROP POLICY IF EXISTS "match_results_select" ON public.match_results;
CREATE POLICY "match_results_select"
ON public.match_results FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.matches m
    WHERE m.id = match_results.match_id
    AND (
      m.player_a_id = auth.uid()
      OR m.player_b_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.tournaments t
        WHERE t.id = m.tournament_id
        AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()) OR t.is_published = true)
      )
    )
  )
);

-- INSERT/UPDATE/DELETE: only organizers
DROP POLICY IF EXISTS "match_results_insert_organizer" ON public.match_results;
CREATE POLICY "match_results_insert_organizer"
ON public.match_results FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.matches m
    JOIN public.tournaments t ON t.id = m.tournament_id
    WHERE m.id = match_results.match_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

DROP POLICY IF EXISTS "match_results_update_organizer" ON public.match_results;
CREATE POLICY "match_results_update_organizer"
ON public.match_results FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.matches m
    JOIN public.tournaments t ON t.id = m.tournament_id
    WHERE m.id = match_results.match_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.matches m
    JOIN public.tournaments t ON t.id = m.tournament_id
    WHERE m.id = match_results.match_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

DROP POLICY IF EXISTS "match_results_delete_organizer" ON public.match_results;
CREATE POLICY "match_results_delete_organizer"
ON public.match_results FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.matches m
    JOIN public.tournaments t ON t.id = m.tournament_id
    WHERE m.id = match_results.match_id
    AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

-- ============================================================
-- notifications table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  data jsonb,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(user_id, is_read);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;

-- SELECT: only owner
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
ON public.notifications FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- INSERT: system can create (organizers for tournament-related notifications)
DROP POLICY IF EXISTS "notifications_insert" ON public.notifications;
CREATE POLICY "notifications_insert"
ON public.notifications FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid() OR public.is_organizer(auth.uid()));

-- UPDATE: only owner can mark as read
DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own"
ON public.notifications FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- DELETE: only owner
DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own"
ON public.notifications FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- ============================================================
-- Count views for registration counts (publicly readable)
-- ============================================================

CREATE OR REPLACE VIEW public.tournament_stats AS
SELECT
  t.id AS tournament_id,
  t.max_participants,
  COUNT(r.id) FILTER (WHERE r.status IN ('pending', 'approved')) AS registered_count,
  COUNT(r.id) FILTER (WHERE r.status = 'approved') AS approved_count
FROM public.tournaments t
LEFT JOIN public.tournament_registrations r ON r.tournament_id = t.id
GROUP BY t.id, t.max_participants;

ALTER VIEW public.tournament_stats SET (security_invoker = true);
GRANT SELECT ON public.tournament_stats TO anon, authenticated;
