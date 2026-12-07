-- Phase 6: onboarding checklists, offboarding/exit + full-and-final
-- settlement tracking, and client placements for companies that act as an
-- HR/staffing agency (the agency is the legal employer; a placement just
-- records which external client the employee/contractor is currently
-- working for, for reporting/billing — it is not a tenant in this system).

create type onboarding_task_status as enum ('pending', 'in_progress', 'completed', 'not_applicable');
create type exit_status as enum ('initiated', 'clearance_in_progress', 'settled', 'completed', 'cancelled');

create table employee_onboarding_tasks (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  task_name text not null,
  description text,
  owner_role text not null default 'hr_user' check (owner_role in ('hr_user', 'company_admin', 'payroll_admin', 'employee')),
  status onboarding_task_status not null default 'pending',
  due_date date,
  display_order integer not null default 0,
  completed_by uuid references user_profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employee_onboarding_tasks_employee_idx on employee_onboarding_tasks (employee_id);

comment on table employee_onboarding_tasks is
  'Self-attested onboarding checklist per employee. Document upload/storage is not implemented — tasks like "submit signed offer letter" are marked done by the responsible party, not backed by a verified attachment.';

create table employee_exits (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  resignation_date date not null,
  last_working_day date not null check (last_working_day >= resignation_date),
  reason text,
  notice_period_days integer,
  status exit_status not null default 'initiated',
  initiated_by uuid references user_profiles(id),
  fnf_gross_dues numeric(14, 2),
  fnf_deductions numeric(14, 2),
  fnf_net_payable numeric(14, 2),
  fnf_notes text,
  fnf_processed_by uuid references user_profiles(id),
  fnf_processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employee_exits_employee_idx on employee_exits (employee_id);

comment on table employee_exits is
  'Tracks a resignation/termination through clearance and full-and-final settlement. Gratuity and leave encashment are not computed by this application — fnf_gross_dues/fnf_deductions are entered manually by payroll after off-system calculation. Does not itself change employees.status/date_of_exit; the settling action does that once, on completion.';

create table employee_exit_clearance_tasks (
  id uuid primary key default gen_random_uuid(),
  exit_id uuid not null references employee_exits(id) on delete cascade,
  task_name text not null,
  owner_role text not null default 'hr_user' check (owner_role in ('hr_user', 'company_admin', 'payroll_admin')),
  is_completed boolean not null default false,
  notes text,
  display_order integer not null default 0,
  completed_by uuid references user_profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index employee_exit_clearance_tasks_exit_idx on employee_exit_clearance_tasks (exit_id);

create table client_placements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  client_name text not null,
  client_contact_name text,
  client_contact_email citext,
  role_at_client text,
  billing_rate numeric(14, 2),
  billing_frequency text check (billing_frequency in ('hourly', 'daily', 'monthly', 'fixed')),
  placement_start_date date not null,
  placement_end_date date,
  status text not null default 'active' check (status in ('active', 'ended')),
  notes text,
  created_by uuid references user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (placement_end_date is null or placement_end_date >= placement_start_date)
);

create index client_placements_employee_idx on client_placements (employee_id);
create index client_placements_company_idx on client_placements (company_id, status);

comment on table client_placements is
  'For companies acting as an HR/staffing agency: records which external client an employee or contractor is currently working for. The company in this system remains the legal employer for payroll/statutory purposes — the client is not a tenant and has no login.';

alter table employee_onboarding_tasks enable row level security;
alter table employee_exits enable row level security;
alter table employee_exit_clearance_tasks enable row level security;
alter table client_placements enable row level security;

-- Onboarding tasks: HR/company admin manage; the employee can see their own
-- tasks and complete the ones assigned to them (owner_role = 'employee').
create policy employee_onboarding_tasks_select_self on employee_onboarding_tasks for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_onboarding_tasks.employee_id and e.user_id = auth.uid()));
create policy employee_onboarding_tasks_select_staff on employee_onboarding_tasks for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_onboarding_tasks.employee_id and public.has_company_permission(e.company_id, 'employees.manage')));
create policy employee_onboarding_tasks_write_staff on employee_onboarding_tasks for all to authenticated
  using (exists (select 1 from employees e where e.id = employee_onboarding_tasks.employee_id and public.has_company_permission(e.company_id, 'employees.manage')))
  with check (exists (select 1 from employees e where e.id = employee_onboarding_tasks.employee_id and public.has_company_permission(e.company_id, 'employees.manage')));
create policy employee_onboarding_tasks_update_self on employee_onboarding_tasks for update to authenticated
  using (owner_role = 'employee' and exists (select 1 from employees e where e.id = employee_onboarding_tasks.employee_id and e.user_id = auth.uid()))
  with check (owner_role = 'employee' and exists (select 1 from employees e where e.id = employee_onboarding_tasks.employee_id and e.user_id = auth.uid()));

-- Exits: the employee can see their own exit record and initiate one for
-- themselves (insert only — not edit afterwards); HR/company admin manage
-- the full lifecycle (clearance, settlement, cancellation).
create policy employee_exits_select_self on employee_exits for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_exits.employee_id and e.user_id = auth.uid()));
create policy employee_exits_select_staff on employee_exits for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_exits.employee_id and public.has_company_permission(e.company_id, 'employees.manage')));
create policy employee_exits_insert_self on employee_exits for insert to authenticated
  with check (exists (select 1 from employees e where e.id = employee_exits.employee_id and e.user_id = auth.uid()));
create policy employee_exits_write_staff on employee_exits for all to authenticated
  using (exists (select 1 from employees e where e.id = employee_exits.employee_id and public.has_company_permission(e.company_id, 'employees.manage')))
  with check (exists (select 1 from employees e where e.id = employee_exits.employee_id and public.has_company_permission(e.company_id, 'employees.manage')));

create policy employee_exit_clearance_tasks_select on employee_exit_clearance_tasks for select to authenticated
  using (
    exists (
      select 1 from employee_exits x join employees e on e.id = x.employee_id
      where x.id = employee_exit_clearance_tasks.exit_id
        and (e.user_id = auth.uid() or public.has_company_permission(e.company_id, 'employees.manage'))
    )
  );
create policy employee_exit_clearance_tasks_write_staff on employee_exit_clearance_tasks for all to authenticated
  using (
    exists (
      select 1 from employee_exits x join employees e on e.id = x.employee_id
      where x.id = employee_exit_clearance_tasks.exit_id and public.has_company_permission(e.company_id, 'employees.manage')
    )
  )
  with check (
    exists (
      select 1 from employee_exits x join employees e on e.id = x.employee_id
      where x.id = employee_exit_clearance_tasks.exit_id and public.has_company_permission(e.company_id, 'employees.manage')
    )
  );

-- Client placements: HR/company admin manage; the employee can view their
-- own placement history (read-only).
create policy client_placements_select_self on client_placements for select to authenticated
  using (exists (select 1 from employees e where e.id = client_placements.employee_id and e.user_id = auth.uid()));
create policy client_placements_select_staff on client_placements for select to authenticated
  using (public.has_company_permission(client_placements.company_id, 'employees.manage'));
create policy client_placements_write_staff on client_placements for all to authenticated
  using (public.has_company_permission(client_placements.company_id, 'employees.manage'))
  with check (public.has_company_permission(client_placements.company_id, 'employees.manage'));
