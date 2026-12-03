-- Phase 1: auto-create a user_profiles row when a Supabase Auth user is
-- created (email/password or Google OAuth). No role or company membership
-- is granted here — that only happens via an explicit invitation accepted
-- by this user, so a new sign-up never gets implicit admin access.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Generic updated_at maintenance.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger companies_set_updated_at before update on companies
  for each row execute function public.set_updated_at();
create trigger user_profiles_set_updated_at before update on user_profiles
  for each row execute function public.set_updated_at();
create trigger company_memberships_set_updated_at before update on company_memberships
  for each row execute function public.set_updated_at();
create trigger employees_set_updated_at before update on employees
  for each row execute function public.set_updated_at();
