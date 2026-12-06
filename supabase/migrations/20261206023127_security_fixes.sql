/*
# Security and access fixes

1. Pin search_path on SECURITY DEFINER / trigger functions.
2. Allow anon to execute is_organizer/is_admin: RLS policies evaluated for
   anonymous visitors call them (they return false for a null uid). Without
   this, browsing tournaments while logged out fails with "permission denied".
3. public_profiles and tournament_stats run with owner rights. They expose only
   non-sensitive columns / aggregate counts; with security_invoker the base-table
   RLS hid other users' rows, so counts showed 0 and player names were missing.
4. Tournaments: organizers can only create/own tournaments as themselves.
5. Registrations: players can only create 'pending' registrations on published
   tournaments, and can only withdraw (not approve) their own registration.
6. Notifications: a registered player may notify that tournament's organizer.
*/

-- 1
ALTER FUNCTION public.is_organizer(uuid)  SET search_path = '';
ALTER FUNCTION public.is_admin(uuid)      SET search_path = '';
ALTER FUNCTION public.handle_new_user()   SET search_path = '';
ALTER FUNCTION public.handle_updated_at() SET search_path = '';

-- 2
GRANT EXECUTE ON FUNCTION public.is_organizer(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid)     TO anon;

-- 3
ALTER VIEW public.public_profiles  SET (security_invoker = false);
ALTER VIEW public.tournament_stats SET (security_invoker = false);

-- 4
DROP POLICY IF EXISTS "tournaments_insert_organizers" ON public.tournaments;
CREATE POLICY "tournaments_insert_organizers" ON public.tournaments
FOR INSERT TO authenticated
WITH CHECK (public.is_organizer(auth.uid()) AND organizer_id = auth.uid());

DROP POLICY IF EXISTS "tournaments_update_owner_or_admin" ON public.tournaments;
CREATE POLICY "tournaments_update_owner_or_admin" ON public.tournaments
FOR UPDATE TO authenticated
USING (organizer_id = auth.uid() OR public.is_admin(auth.uid()))
WITH CHECK (
  (organizer_id = auth.uid() AND public.is_organizer(auth.uid()))
  OR public.is_admin(auth.uid())
);

-- 5
DROP POLICY IF EXISTS "registrations_insert_self" ON public.tournament_registrations;
CREATE POLICY "registrations_insert_self" ON public.tournament_registrations
FOR INSERT TO authenticated
WITH CHECK (
  player_id = auth.uid()
  AND status = 'pending'
  AND reviewed_at IS NULL
  AND reviewed_by IS NULL
  AND EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = tournament_registrations.tournament_id AND t.is_published
  )
);

CREATE OR REPLACE FUNCTION public.guard_registration_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  -- service role / SQL editor, or the tournament's organizer / an admin: unrestricted
  IF auth.uid() IS NULL OR EXISTS (
       SELECT 1 FROM public.tournaments t
       WHERE t.id = NEW.tournament_id
         AND (t.organizer_id = auth.uid() OR public.is_admin(auth.uid()))) THEN
    RETURN NEW;
  END IF;

  -- players: may edit their details or withdraw, nothing else
  IF NEW.player_id <> OLD.player_id
     OR NEW.tournament_id <> OLD.tournament_id
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
     OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'withdrawn') THEN
    RAISE EXCEPTION 'Players can only withdraw their registration'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.guard_registration_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS registrations_guard_update ON public.tournament_registrations;
CREATE TRIGGER registrations_guard_update
  BEFORE UPDATE ON public.tournament_registrations
  FOR EACH ROW EXECUTE FUNCTION public.guard_registration_update();

-- 6
DROP POLICY IF EXISTS "notifications_insert" ON public.notifications;
CREATE POLICY "notifications_insert" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  OR public.is_organizer(auth.uid())
  OR EXISTS (
    SELECT 1
    FROM public.tournament_registrations r
    JOIN public.tournaments t ON t.id = r.tournament_id
    WHERE r.player_id = auth.uid()
      AND t.organizer_id = notifications.user_id
  )
);
