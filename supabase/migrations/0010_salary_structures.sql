-- Phase 2: salary structure templates (reusable component sets) and the
-- effective-dated assignment of a template + CTC to a specific employee.

create table salary_structure_templates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  description text,
  basis text not null default 'annual_ctc' check (basis in ('annual_ctc', 'monthly_gross')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name)
);

create table salary_structure_template_components (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references salary_structure_templates(id) on delete cascade,
  component_id uuid not null references salary_components(id),
  override_percentage_value numeric(6, 3),
  override_fixed_amount numeric(14, 2),
  is_balancing_component boolean not null default false,
  unique (template_id, component_id)
);

comment on table salary_structure_template_components is
  'At most one row per template may have is_balancing_component = true; enforced at the application layer (absorbs CTC - sum(other components), must stay >= 0).';

-- Effective-dated: a new row is inserted for every revision rather than
-- mutating the old one, so finalized payroll snapshots (see 0012) keep
-- referencing the structure that applied when they were calculated.
create table employee_salary_assignments (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  template_id uuid not null references salary_structure_templates(id),
  annual_ctc numeric(14, 2) not null check (annual_ctc >= 0),
  effective_from date not null,
  effective_to date,
  revision_reason text,
  created_by uuid references user_profiles(id),
  created_at timestamptz not null default now(),
  constraint employee_salary_assignments_date_range check (effective_to is null or effective_to >= effective_from)
);

create index employee_salary_assignments_employee_idx on employee_salary_assignments (employee_id, effective_from desc);
create unique index employee_salary_assignments_one_current_idx
  on employee_salary_assignments (employee_id) where effective_to is null;
