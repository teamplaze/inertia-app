-- Applied by hand to dev (2026-12-28) and prod (2026-12-29).
-- Users could set their own profiles.user_type to admin, and the
-- waitlist_email_list view was readable without login.

begin;

-- Users can only edit the profile form's columns
revoke insert, update, delete on public.profiles from public, anon, authenticated;
grant update (phone, address, socials, updated_at) on public.profiles to authenticated;

-- Users can only read their own profile
drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);

-- Only the server can read the waitlist email list
alter view public.waitlist_email_list set (security_invoker = true);
revoke all on public.waitlist_email_list from public, anon, authenticated;
grant select on public.waitlist_email_list to service_role;

commit;
