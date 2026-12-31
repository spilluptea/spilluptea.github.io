
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.notify_on_reaction() from public, anon, authenticated;
revoke execute on function public.notify_on_comment() from public, anon, authenticated;
revoke execute on function public.notify_on_follow() from public, anon, authenticated;
revoke execute on function public.has_role(uuid, app_role) from public, anon;
