SELECT
  ur.user_id,
  u.email,
  ur.role
FROM public.user_roles ur
JOIN auth.users u
  ON u.id = ur.user_id
WHERE u.email = 'arnabbarman7979@gmail.com';