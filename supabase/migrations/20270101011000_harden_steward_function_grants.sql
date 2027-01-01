-- Restrict EXECUTE on new SECURITY DEFINER helpers and trigger function.
REVOKE ALL ON FUNCTION public.is_steward() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_steward() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_office_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_office_staff() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.touch_office_thread_on_message() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.touch_office_thread_on_message() TO service_role;
