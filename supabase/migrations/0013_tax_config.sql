-- Phase 3: versioned, source-referenced Indian income tax configuration.
-- Nothing here is auto-applied to payroll until an admin flips a tax_year's
-- status from 'draft' to 'reviewed'/'active' (enforced at the application
-- layer); this migration seeds one illustrative year, not a guarantee of
-- correctness for any real payroll run.

create type tax_year_status as enum ('draft', 'reviewed', 'active', 'archived');
create type tax_regime as enum ('old', 'new');
create type governing_tax_act as enum ('income_tax_act_1961', 'income_tax_act_2025');

create table tax_years (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade, -- null = global/shared default, overridable per company
  financial_year text not null, -- e.g. '2025-26'
  assessment_year text, -- e.g. '2026-27'; the Income-tax Act, 2025 replaces this with a single "tax year", kept nullable for that transition
  governing_act governing_tax_act not null default 'income_tax_act_1961',
  status tax_year_status not null default 'draft',
  source_reference text not null,
  notes text,
  created_by uuid references user_profiles(id),
  reviewed_by uuid references user_profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (company_id, financial_year)
);

comment on table tax_years is
  'status must be reviewed/active before the UI will use a year''s rules for an employee-facing tax estimate; draft years are visible to admins only, clearly marked unverified.';

create table tax_regime_configs (
  id uuid primary key default gen_random_uuid(),
  tax_year_id uuid not null references tax_years(id) on delete cascade,
  regime tax_regime not null,
  standard_deduction numeric(12, 2) not null default 0,
  rebate_income_limit numeric(14, 2), -- section 87A: taxable income at/below this gets a rebate
  rebate_max_amount numeric(12, 2),
  cess_percent numeric(5, 2) not null default 4,
  is_default_regime boolean not null default false,
  notes text,
  unique (tax_year_id, regime)
);

create table tax_slabs (
  id uuid primary key default gen_random_uuid(),
  tax_regime_config_id uuid not null references tax_regime_configs(id) on delete cascade,
  slab_order integer not null,
  income_from numeric(14, 2) not null,
  income_to numeric(14, 2), -- null = no upper bound (top slab)
  rate_percent numeric(5, 2) not null,
  unique (tax_regime_config_id, slab_order)
);

-- Surcharge is modeled but marginal relief is NOT computed (see
-- src/lib/tax/calculation.ts) — the UI flags any case where surcharge
-- applies as needing manual professional review rather than silently
-- producing a number that omits marginal relief.
create table tax_surcharge_brackets (
  id uuid primary key default gen_random_uuid(),
  tax_regime_config_id uuid not null references tax_regime_configs(id) on delete cascade,
  income_threshold numeric(14, 2) not null,
  surcharge_percent numeric(5, 2) not null,
  unique (tax_regime_config_id, income_threshold)
);

create index tax_years_company_idx on tax_years (company_id);
create index tax_regime_configs_year_idx on tax_regime_configs (tax_year_id);
create index tax_slabs_config_idx on tax_slabs (tax_regime_config_id);
create index tax_surcharge_brackets_config_idx on tax_surcharge_brackets (tax_regime_config_id);
