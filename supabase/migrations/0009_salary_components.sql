-- Phase 2: configurable salary component catalog. Components are defined
-- per company so wording/limits can vary, but the catalog is small and
-- admin-managed rather than hardcoded in application code.

create type component_category as enum (
  'earning',
  'deduction',
  'reimbursement',
  'benefit',
  'employer_contribution',
  'provision'
);

create type component_calc_type as enum ('fixed_amount', 'percentage', 'formula_balance');
create type component_frequency as enum ('monthly', 'annual', 'one_time');
create type percentage_base as enum ('ctc', 'gross', 'basic', 'other_component');

create table salary_components (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  category component_category not null,
  calc_type component_calc_type not null default 'fixed_amount',
  percentage_base percentage_base,
  percentage_base_component_id uuid references salary_components(id),
  percentage_value numeric(6, 3),
  frequency component_frequency not null default 'monthly',
  min_amount numeric(14, 2),
  max_amount numeric(14, 2),
  display_order integer not null default 0,
  is_taxable boolean not null default true,
  included_in_gross boolean not null default true,
  included_in_ctc boolean not null default true,
  included_in_take_home boolean not null default true,
  proratable boolean not null default true,
  requires_proof boolean not null default false,
  show_on_payslip boolean not null default true,
  is_active boolean not null default true,
  effective_from date not null default current_date,
  effective_to date,
  created_at timestamptz not null default now(),
  unique (company_id, code),
  constraint salary_components_percentage_check check (
    calc_type <> 'percentage' or (percentage_base is not null and percentage_value is not null)
  ),
  constraint salary_components_percentage_base_component_check check (
    percentage_base <> 'other_component' or percentage_base_component_id is not null
  )
);

comment on table salary_components is
  'Formula validation (no circular percentage_base_component_id references) is enforced at the application layer before insert/update.';

create index salary_components_company_idx on salary_components (company_id);

-- Seed common Indian components per company on creation via application
-- code (see lib/compensation/default-components.ts) rather than a global
-- migration row, since component wording/limits are company-editable.
