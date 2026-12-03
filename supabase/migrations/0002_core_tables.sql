-- Phase 1: companies, roles/permissions, user profiles, company memberships.
-- Multi-company isolation is enforced from day one via company_memberships,
-- even for single-company deployments, so RLS policies never need retrofitting.

create table companies (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  display_name text not null,
  pan text,
  tan text,
  logo_url text,
  website text,
  address jsonb not null default '{}'::jsonb,
  contact_email citext,
  contact_phone text,
  financial_year_start_month smallint not null default 4 check (financial_year_start_month between 1 and 12),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table companies is 'Top-level tenant. All operational tables hang off company_id for isolation.';

-- Effective-dated company payroll/statutory settings. A null effective_to
-- row is the current setting; history is preserved for audit and for
-- recalculating historical payroll under the rules that applied then.
create table company_settings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  pf_establishment_code text,
  esi_registration_number text,
  professional_tax_registration jsonb not null default '{}'::jsonb,
  payroll_cycle_start_day smallint not null default 1 check (payroll_cycle_start_day between 1 and 28),
  salary_payment_day smallint not null default 1 check (salary_payment_day between 1 and 28),
  salary_rounding text not null default 'nearest_rupee' check (salary_rounding in ('nearest_rupee', 'round_down', 'round_up', 'no_rounding')),
  lop_calculation_basis text not null default 'calendar_days' check (lop_calculation_basis in ('calendar_days', 'working_days')),
  default_payslip_template text not null default 'classic',
  effective_from date not null default current_date,
  effective_to date,
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint company_settings_date_range check (effective_to is null or effective_to >= effective_from)
);

create index company_settings_company_current_idx on company_settings (company_id) where effective_to is null;

create table roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  is_system boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table roles is 'super_admin is global and not tied to a company membership; see user_profiles.is_super_admin.';

insert into roles (code, name, description) values
  ('company_admin', 'Company Admin', 'Manages company profile, payroll settings, and users'),
  ('payroll_admin', 'Payroll Administrator', 'Prepares and processes payroll, generates payslips'),
  ('hr_user', 'HR User', 'Manages employee profiles and employment details'),
  ('employee', 'Employee', 'Self-service access to own records'),
  ('approver', 'Reviewer / Approver', 'Reviews and approves payroll and declarations');

create table permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text
);

insert into permissions (code, description) values
  ('company.manage', 'Manage company profile and settings'),
  ('users.manage', 'Invite and manage company users and roles'),
  ('employees.manage', 'Create and edit employee records'),
  ('employees.view', 'View employee records'),
  ('compensation.manage', 'Configure salary components and structures'),
  ('compensation.view', 'View compensation details'),
  ('payroll.process', 'Run and submit payroll'),
  ('payroll.approve', 'Approve and finalize payroll'),
  ('payroll.view', 'View payroll data and payslips'),
  ('declarations.review', 'Review employee tax declarations'),
  ('reports.export', 'Export reports and payroll data'),
  ('audit.view', 'View audit logs');

create table role_permissions (
  role_id uuid not null references roles(id) on delete cascade,
  permission_id uuid not null references permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r, permissions p
where
  (r.code = 'company_admin')
  or (r.code = 'payroll_admin' and p.code in ('employees.view', 'compensation.view', 'payroll.process', 'payroll.view', 'declarations.review', 'reports.export'))
  or (r.code = 'hr_user' and p.code in ('employees.manage', 'employees.view', 'compensation.view'))
  or (r.code = 'approver' and p.code in ('payroll.approve', 'payroll.view', 'declarations.review', 'employees.view'))
  or (r.code = 'employee' and p.code in ('payroll.view'));

-- One row per authenticated user, mirroring auth.users. Created via trigger
-- on signup (see 0006_auth_triggers.sql).
create table user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email citext not null,
  phone text,
  is_super_admin boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table company_memberships (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  user_id uuid not null references user_profiles(id) on delete cascade,
  role_id uuid not null references roles(id),
  status membership_status not null default 'invited',
  invited_by uuid references user_profiles(id),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, user_id, role_id)
);

create index company_memberships_user_idx on company_memberships (user_id) where status = 'active';
create index company_memberships_company_idx on company_memberships (company_id) where status = 'active';
