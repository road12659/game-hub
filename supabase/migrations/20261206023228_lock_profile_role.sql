/*
# Lock profiles.role and profiles.email against self-modification

Supabase's default privileges grant anon/authenticated UPDATE on every column of
new public tables, so the column-limited GRANT UPDATE in the core migration had
no effect: a player could run `update profiles set role = 'admin'` on their own
row. Revoke the table-wide privilege and re-grant only the editable columns.
Role changes must be made by an admin via SQL (service role).
*/

REVOKE UPDATE ON public.profiles FROM anon, authenticated;
REVOKE INSERT, DELETE ON public.profiles FROM anon;

GRANT UPDATE (
  display_name, username, bio, country, avatar_url, preferred_game_id,
  efootball_gamer_tag, efootball_id, codm_username, codm_player_id,
  platform, phone, updated_at
) ON public.profiles TO authenticated;
