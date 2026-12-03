-- Phase 2: monthly payroll runs and their immutable, per-employee snapshots.
-- A payroll run moves through a fixed status lifecycle. Once 'finalized' it
-- is never mutated — a correction creates a new run for the same period
-- (see payroll_runs.supersedes_run_id) rather than editing history, so a
-- later change to tax rules or salary structures can never silently alter
-- an already-finalized payslip.

create type payroll_run_status as enum (
  'draft',
  'calculated',
  'submitted',
  'approved',
  'finalized',
  'paid',
  'cancelled'
);

create table payroll_runs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  period_month date not null, -- first day of the calendar month, e.g. 2026-04-01
  financial_year text not null, -- e.g. '2026-27', derived from period_month and company FY start
  status payroll_run_status not null default 'draft',
  supersedes_run_id uuid references payroll_runs(id),
  notes text,
  created_by uuid references user_profiles(id),
  submitted_by uuid references user_profiles(id),
  submitted_at timestamptz,
  approved_by uuid references user_profiles(id),
  approved_at timestamptz,
  finalized_at timestamptz,
  payment_date date,
  payment_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table payroll_runs is
  'Only one non-cancelled run per (company_id, period_month) may be active (not finalized/paid) at a time; enforced at the application layer alongside the duplicate-prevention check before creating a new draft.';

create index payroll_runs_company_period_idx on payroll_runs (company_id, period_month desc);

create table payroll_approvals (
  id uuid primary key default gen_random_uuid(),
  payroll_run_id uuid not null references payroll_runs(id) on delete cascade,
  action text not null, -- 'submitted', 'approved', 'rejected', 'finalized', 'cancelled'
  actor_user_id uuid references user_profiles(id),
  comments text,
  created_at timestamptz not null default now()
);

create index payroll_approvals_run_idx on payroll_approvals (payroll_run_id);

-- One row per employee included in a run. line_items holds the full
-- earnings/deductions/employer-contribution breakdown as computed, so the
-- snapshot is self-contained and independent of later changes to
-- salary_components or employee_salary_assignments.
create table payroll_run_employees (
  id uuid primary key default gen_random_uuid(),
  payroll_run_id uuid not null references payroll_runs(id) on delete cascade,
  employee_id uuid not null references employees(id),
  employee_snapshot jsonb not null,
  paid_days numeric(5, 2) not null,
  total_days numeric(5, 2) not null,
  lop_days numeric(5, 2) not null default 0,
  gross_earnings numeric(14, 2) not null,
  total_deductions numeric(14, 2) not null,
  employer_contributions numeric(14, 2) not null,
  tds_amount numeric(14, 2) not null default 0,
  net_pay numeric(14, 2) not null,
  line_items jsonb not null, -- [{ component_code, name, category, amount }]
  has_exception boolean not null default false,
  exception_notes text,
  created_at timestamptz not null default now(),
  unique (payroll_run_id, employee_id)
);

create index payroll_run_employees_run_idx on payroll_run_employees (payroll_run_id);
create index payroll_run_employees_employee_idx on payroll_run_employees (employee_id);

-- One-off earnings/deductions an admin adds for a specific run before
-- calculation (bonus, reimbursement, loan recovery, arrears). Consumed by
-- the calculation engine and copied into payroll_run_employees.line_items.
create table payroll_run_adjustments (
  id uuid primary key default gen_random_uuid(),
  payroll_run_id uuid not null references payroll_runs(id) on delete cascade,
  employee_id uuid not null references employees(id),
  component_id uuid references salary_components(id),
  label text not null,
  category component_category not null,
  amount numeric(14, 2) not null,
  created_by uuid references user_profiles(id),
  created_at timestamptz not null default now()
);

create index payroll_run_adjustments_run_idx on payroll_run_adjustments (payroll_run_id, employee_id);
