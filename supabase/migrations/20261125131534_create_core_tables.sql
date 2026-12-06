/*
# Create Core Tables: profiles, games, and role helpers

## Overview
This migration creates the foundational tables for Gaming Arena:
- `profiles`: extends Supabase auth.users with gaming profile data and role
- `games`: configurable game catalog (eFootball, CODM, etc.)
- Helper SECURITY DEFINER functions for role checks (is_organizer, is_admin)
- Auto-profile-creation trigger on auth.users signup
- A `public_profiles` view exposing only non-sensitive profile fields

## Tables Created

### profiles
- `id` (uuid PK, references auth.users) — one row per user
- `email` (text, not null) — copied from auth.users on signup
- `role` (text, default 'player') — 'player' | 'organizer' | 'admin'; users CANNOT self-assign organizer/admin
- `display_name`, `username`, `bio`, `country`, `avatar_url` — public profile fields
- `preferred_game_id` (uuid FK games) — preferred game
- `efootball_gamer_tag`, `efootball_id`, `codm_username`, `codm_player_id` — game-specific IDs
- `platform` (text) — gaming device/platform
- `phone` (text) — private contact number, never publicly exposed
- `created_at`, `updated_at` (timestamptz)

### games
- `id` (uuid PK), `name`, `slug` (unique), `description`, `logo_url`, `color`, `is_active`, `sort_order`, `created_at`

### public_profiles (view)
- Exposes non-sensitive profile fields (no email, phone, or role)

## Security
- RLS enabled on all tables
- profiles: owner reads full profile; organizers/admins read all; self-insert (player role only); self-update (role excluded from grant); self-delete
- games: public SELECT; organizer-only INSERT/UPDATE/DELETE
- Role helper functions are SECURITY DEFINER to bypass RLS safely
- Auto-profile-creation trigger on signup
*/

-- ============================================================
-- games table (must exist before profiles FK)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text,
  logo_url text,
  color text DEFAULT '#3b82f6',
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- profiles table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'player',
  display_name text,
  username text UNIQUE,
  bio text,
  country text DEFAULT 'Ghana',
  avatar_url text,
  preferred_game_id uuid REFERENCES public.games(id),
  efootball_gamer_tag text,
  efootball_id text,
  codm_username text,
  codm_player_id text,
  platform text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- Helper functions for role-based access (SECURITY DEFINER)
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_organizer(uid uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = uid AND role IN ('organizer', 'admin')
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_organizer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_organizer(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin(uid uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = uid AND role = 'admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;

-- ============================================================
-- RLS: games
-- ============================================================

ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.games TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.games TO authenticated;

DROP POLICY IF EXISTS "games_select_public" ON public.games;
CREATE POLICY "games_select_public"
ON public.games FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "games_insert_organizers" ON public.games;
CREATE POLICY "games_insert_organizers"
ON public.games FOR INSERT
TO authenticated
WITH CHECK (public.is_organizer(auth.uid()));

DROP POLICY IF EXISTS "games_update_organizers" ON public.games;
CREATE POLICY "games_update_organizers"
ON public.games FOR UPDATE
TO authenticated
USING (public.is_organizer(auth.uid()))
WITH CHECK (public.is_organizer(auth.uid()));

DROP POLICY IF EXISTS "games_delete_organizers" ON public.games;
CREATE POLICY "games_delete_organizers"
ON public.games FOR DELETE
TO authenticated
USING (public.is_organizer(auth.uid()));

-- ============================================================
-- RLS: profiles
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Column-restricted UPDATE prevents users from changing role or email
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT ON public.profiles TO authenticated;
GRANT UPDATE (display_name, username, bio, country, avatar_url, preferred_game_id, efootball_gamer_tag, efootball_id, codm_username, codm_player_id, platform, phone, updated_at) ON public.profiles TO authenticated;
GRANT DELETE ON public.profiles TO authenticated;

-- SELECT: owner sees full profile; organizers/admins see all profiles (for management)
DROP POLICY IF EXISTS "profiles_select_own_or_staff" ON public.profiles;
CREATE POLICY "profiles_select_own_or_staff"
ON public.profiles FOR SELECT
TO authenticated
USING (
  auth.uid() = id
  OR public.is_organizer(auth.uid())
);

-- INSERT: only self, only with role='player' (prevents privilege escalation)
DROP POLICY IF EXISTS "profiles_insert_self_player_only" ON public.profiles;
CREATE POLICY "profiles_insert_self_player_only"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = id
  AND role = 'player'
);

-- UPDATE: only self (role column is excluded from grant)
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- DELETE: only self
DROP POLICY IF EXISTS "profiles_delete_self" ON public.profiles;
CREATE POLICY "profiles_delete_self"
ON public.profiles FOR DELETE
TO authenticated
USING (auth.uid() = id);

-- ============================================================
-- public_profiles view (excludes email, phone, role)
-- ============================================================

CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  id,
  display_name,
  username,
  bio,
  country,
  avatar_url,
  preferred_game_id,
  efootball_gamer_tag,
  efootball_id,
  codm_username,
  codm_player_id,
  platform,
  created_at
FROM public.profiles;

ALTER VIEW public.public_profiles SET (security_invoker = true);

GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- ============================================================
-- Auto-create profile on signup
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, NEW.email, 'player');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- updated_at trigger
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================
-- Seed games
-- ============================================================

INSERT INTO public.games (name, slug, description, color, sort_order) VALUES
('eFootball', 'efootball', 'Competitive football simulation by Konami. Play 1v1 matches using eFootball multiplayer mode.', '#22c55e', 1),
('Call of Duty Mobile', 'codm', 'Mobile FPS multiplayer. Compete in 1v1 or team-based matches using CODM multiplayer.', '#f97316', 2)
ON CONFLICT (slug) DO NOTHING;
