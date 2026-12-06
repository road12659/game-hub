/*
# FC Mobile gaming IDs on profiles

Adds fcmobile_username / fcmobile_player_id, lets owners edit them (column-level
UPDATE grant, consistent with lock_profile_role), and exposes them on the
public_profiles view (columns appended; view keeps owner rights).
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS fcmobile_username text,
  ADD COLUMN IF NOT EXISTS fcmobile_player_id text;

GRANT UPDATE (fcmobile_username, fcmobile_player_id) ON public.profiles TO authenticated;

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
  created_at,
  fcmobile_username,
  fcmobile_player_id
FROM public.profiles;

ALTER VIEW public.public_profiles SET (security_invoker = false);
GRANT SELECT ON public.public_profiles TO anon, authenticated;
