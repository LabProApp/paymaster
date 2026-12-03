-- Phase 1: RLS helper functions.
-- These are SECURITY DEFINER so policies on company_memberships itself can
-- call them without recursive RLS evaluation (a documented Supabase pattern).
-- search_path is pinned to prevent search_path hijacking.

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_super_admin from user_profiles where id = auth.uid()), false);
$$;

create or replace function public.active_company_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select company_id from company_memberships
  where user_id = auth.uid() and status = 'active';
$$;

create or replace function public.is_company_member(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin() or exists (
    select 1 from company_memberships
    where company_id = p_company_id and user_id = auth.uid() and status = 'active'
  );
$$;

create or replace function public.has_company_permission(p_company_id uuid, p_permission_code text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin() or exists (
    select 1
    from company_memberships cm
    join role_permissions rp on rp.role_id = cm.role_id
    join permissions p on p.id = rp.permission_id
    where cm.company_id = p_company_id
      and cm.user_id = auth.uid()
      and cm.status = 'active'
      and p.code = p_permission_code
  );
$$;

create or replace function public.current_employee_id(p_company_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from employees where company_id = p_company_id and user_id = auth.uid();
$$;
