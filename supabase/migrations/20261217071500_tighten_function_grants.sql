-- Signed-out (anon) callers can't run these; signed-in users can (each checks auth.uid() itself).
revoke execute on function public.create_crew(text) from public, anon;
revoke execute on function public.join_crew(text) from public, anon;
revoke execute on function public.save_workout(jsonb) from public, anon;
revoke execute on function public.is_buddy(uuid) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.create_crew(text) to authenticated;
grant execute on function public.join_crew(text) to authenticated;
grant execute on function public.save_workout(jsonb) to authenticated;
grant execute on function public.is_buddy(uuid) to authenticated;
