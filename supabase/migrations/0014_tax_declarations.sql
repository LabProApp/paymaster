-- Phase 3: employee investment declarations, HRA claims, other income, and
-- prior-employer income/TDS — the inputs the tax estimate is built from.

create type declaration_status as enum ('draft', 'submitted', 'approved', 'rejected', 'needs_correction');
create type other_income_type as enum (
  'house_property',
  'other_sources',
  'capital_gains',
  'business_professional',
  'presumptive_business'
);

-- Section-wise declarations (80C, 80D, 80E, 80G, etc.). section_code is a
-- free-text field validated at the application layer against the sections
-- configured as supported for the relevant tax year, rather than a DB enum,
-- so new sections don't require a migration.
create table employee_tax_declarations (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  financial_year text not null,
  section_code text not null,
  description text,
  declared_amount numeric(12, 2) not null check (declared_amount >= 0),
  approved_amount numeric(12, 2),
  proof_submitted boolean not null default false,
  status declaration_status not null default 'draft',
  reviewer_id uuid references user_profiles(id),
  reviewer_comments text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employee_tax_declarations_employee_idx on employee_tax_declarations (employee_id, financial_year);

comment on table employee_tax_declarations is
  'Document upload/storage is not implemented in this phase; proof_submitted is a self-attested flag, not a verified attachment.';

create table employee_hra_claims (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  financial_year text not null,
  rent_paid_annual numeric(12, 2) not null check (rent_paid_annual >= 0),
  city_type text not null check (city_type in ('metro', 'non_metro')),
  landlord_pan text,
  status declaration_status not null default 'draft',
  reviewer_id uuid references user_profiles(id),
  reviewer_comments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, financial_year)
);

create table employee_other_income (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  financial_year text not null,
  income_type other_income_type not null,
  amount numeric(14, 2) not null,
  is_loss boolean not null default false,
  description text,
  created_at timestamptz not null default now()
);

create index employee_other_income_employee_idx on employee_other_income (employee_id, financial_year);

comment on table employee_other_income is
  'Set-off and carry-forward of losses across income heads is not computed by this application — flagged as unsupported in the tax summary UI when a loss is present.';

create table employee_prior_employer_income (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  financial_year text not null,
  employer_name text,
  gross_salary numeric(14, 2) not null default 0,
  tds_deducted numeric(14, 2) not null default 0,
  created_at timestamptz not null default now(),
  unique (employee_id, financial_year, employer_name)
);

create table employee_regime_preferences (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  financial_year text not null,
  regime tax_regime not null,
  submitted_at timestamptz not null default now(),
  unique (employee_id, financial_year)
);

comment on table employee_regime_preferences is
  'Records the regime the employee asked payroll to use for TDS purposes only. This is independent of, and does not constitute, the regime choice or filing made on the employee''s own income tax return.';
