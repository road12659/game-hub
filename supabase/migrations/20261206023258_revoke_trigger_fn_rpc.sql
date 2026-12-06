/*
# Hide trigger-only function from the REST API

handle_new_user() only runs as the auth.users trigger; it should not be
callable via /rest/v1/rpc. Triggers still fire without EXECUTE privilege.
*/

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
