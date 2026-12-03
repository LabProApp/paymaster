-- Phase 1: enable RLS and define policies for every tenant-scoped table.
-- Reference tables (roles, permissions, role_permissions) are readable by
-- any authenticated user and writable only via migrations/service role.

alter table companies enable row level security;
alter table company_settings enable row level security;
alter table roles enable row level security;
alter table permissions enable row level security;
alter table role_permissions enable row level security;
alter table user_profiles enable row level security;
alter table company_memberships enable row level security;
alter table locations enable row level security;
alter table departments enable row level security;
alter table designations enable row level security;
alter table cost_centers enable row level security;
alter table employees enable row level security;
alter table employee_employment_history enable row level security;
alter table audit_logs enable row level security;

-- Reference data: readable by any authenticated user.
create policy roles_select on roles for select to authenticated using (true);
create policy permissions_select on permissions for select to authenticated using (true);
create policy role_permissions_select on role_permissions for select to authenticated using (true);

-- companies
create policy companies_select on companies for select to authenticated
  using (public.is_company_member(id));
create policy companies_insert on companies for insert to authenticated
  with check (public.is_super_admin());
create policy companies_update on companies for update to authenticated
  using (public.has_company_permission(id, 'company.manage'))
  with check (public.has_company_permission(id, 'company.manage'));

-- company_settings
create policy company_settings_select on company_settings for select to authenticated
  using (public.is_company_member(company_id));
create policy company_settings_write on company_settings for all to authenticated
  using (public.has_company_permission(company_id, 'company.manage'))
  with check (public.has_company_permission(company_id, 'company.manage'));

-- user_profiles: a user always sees their own profile; company admins and
-- HR see profiles of users who share a company membership with them.
create policy user_profiles_select_self on user_profiles for select to authenticated
  using (id = auth.uid());
create policy user_profiles_select_company on user_profiles for select to authenticated
  using (
    public.is_super_admin()
    or exists (
      select 1 from company_memberships mine
      join company_memberships theirs on theirs.company_id = mine.company_id
      where mine.user_id = auth.uid() and mine.status = 'active'
        and theirs.user_id = user_profiles.id and theirs.status = 'active'
    )
  );
create policy user_profiles_update_self on user_profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- company_memberships
create policy company_memberships_select on company_memberships for select to authenticated
  using (user_id = auth.uid() or public.has_company_permission(company_id, 'users.manage'));
create policy company_memberships_write on company_memberships for all to authenticated
  using (public.has_company_permission(company_id, 'users.manage'))
  with check (public.has_company_permission(company_id, 'users.manage'));

-- Lets an invited user accept their own invitation (flip invited -> active)
-- without granting users.manage; they can still only ever touch their own row.
create policy company_memberships_accept_own on company_memberships for update to authenticated
  using (user_id = auth.uid() and status = 'invited')
  with check (user_id = auth.uid() and status = 'active');

-- org structure: viewable by any company member, writable by HR/company admin.
create policy locations_select on locations for select to authenticated
  using (public.is_company_member(company_id));
create policy locations_write on locations for all to authenticated
  using (public.has_company_permission(company_id, 'employees.manage'))
  with check (public.has_company_permission(company_id, 'employees.manage'));

create policy departments_select on departments for select to authenticated
  using (public.is_company_member(company_id));
create policy departments_write on departments for all to authenticated
  using (public.has_company_permission(company_id, 'employees.manage'))
  with check (public.has_company_permission(company_id, 'employees.manage'));

create policy designations_select on designations for select to authenticated
  using (public.is_company_member(company_id));
create policy designations_write on designations for all to authenticated
  using (public.has_company_permission(company_id, 'employees.manage'))
  with check (public.has_company_permission(company_id, 'employees.manage'));

create policy cost_centers_select on cost_centers for select to authenticated
  using (public.is_company_member(company_id));
create policy cost_centers_write on cost_centers for all to authenticated
  using (public.has_company_permission(company_id, 'employees.manage'))
  with check (public.has_company_permission(company_id, 'employees.manage'));

-- employees: HR/payroll/company admin see all employees in their company;
-- an employee sees only their own record.
create policy employees_select_staff on employees for select to authenticated
  using (public.has_company_permission(company_id, 'employees.view'));
create policy employees_select_self on employees for select to authenticated
  using (user_id = auth.uid());
create policy employees_write on employees for insert to authenticated
  with check (public.has_company_permission(company_id, 'employees.manage'));
create policy employees_update on employees for update to authenticated
  using (public.has_company_permission(company_id, 'employees.manage'))
  with check (public.has_company_permission(company_id, 'employees.manage'));

create policy employee_history_select on employee_employment_history for select to authenticated
  using (
    exists (
      select 1 from employees e
      where e.id = employee_employment_history.employee_id
        and (public.has_company_permission(e.company_id, 'employees.view') or e.user_id = auth.uid())
    )
  );
create policy employee_history_write on employee_employment_history for insert to authenticated
  with check (
    exists (
      select 1 from employees e
      where e.id = employee_employment_history.employee_id
        and public.has_company_permission(e.company_id, 'employees.manage')
    )
  );

-- audit_logs: readable by holders of audit.view in that company, or by the
-- super admin for company_id is null rows. Never updatable or deletable
-- (append-only) — no update/delete policies are defined, so both are denied.
create policy audit_logs_select on audit_logs for select to authenticated
  using (
    (company_id is not null and public.has_company_permission(company_id, 'audit.view'))
    or (company_id is null and public.is_super_admin())
  );
create policy audit_logs_insert on audit_logs for insert to authenticated
  with check (company_id is null or public.is_company_member(company_id));
