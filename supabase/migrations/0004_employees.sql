-- Phase 1: employee master data and employment change history.
-- Sensitive fields (PAN, bank account) are stored as plain text here and
-- relied on Postgres/Supabase disk encryption at rest; masking in listings
-- and exports is enforced at the application layer (see lib/employees/mask.ts).
-- Column-level encryption is listed as a Phase 5 hardening item.

create table employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  user_id uuid references user_profiles(id),
  employee_code text not null,

  first_name text not null,
  last_name text,
  preferred_name text,
  personal_email citext,
  official_email citext,
  mobile text,
  date_of_birth date,
  gender gender_type,
  residential_address jsonb not null default '{}'::jsonb,

  date_of_joining date not null,
  date_of_exit date,
  employment_type employment_type not null default 'full_time',
  status employee_status not null default 'active',

  department_id uuid references departments(id),
  designation_id uuid references designations(id),
  location_id uuid references locations(id),
  cost_center_id uuid references cost_centers(id),
  reporting_manager_id uuid references employees(id),

  pan_number text,
  uan_number text,
  pf_number text,
  esi_number text,

  bank_account_number text,
  bank_ifsc text,
  bank_name text,
  bank_account_holder_name text,

  created_by uuid references user_profiles(id),
  updated_by uuid references user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (company_id, employee_code)
);

create index employees_company_idx on employees (company_id);
create index employees_user_idx on employees (user_id);
create index employees_status_idx on employees (company_id, status);
create index employees_name_search_idx on employees using gin (
  to_tsvector('simple', coalesce(first_name, '') || ' ' || coalesce(last_name, '') || ' ' || coalesce(employee_code, ''))
);

-- Append-only log of employment changes (status, department, designation,
-- manager, location changes) kept separately from payroll-affecting salary
-- revisions (see compensation module, Phase 2).
create table employee_employment_history (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  change_type text not null,
  effective_date date not null,
  previous_value jsonb,
  new_value jsonb,
  changed_by uuid references user_profiles(id),
  created_at timestamptz not null default now()
);

create index employee_employment_history_employee_idx on employee_employment_history (employee_id);
