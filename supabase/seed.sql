-- Demo seed data for local development only. Clearly fictitious — do not
-- use these values, PAN formats, or bank details as real reference data.
-- Run after migrations: supabase db reset (applies migrations then this file).

insert into companies (id, legal_name, display_name, pan, tan, contact_email, financial_year_start_month)
values (
  '00000000-0000-0000-0000-000000000001',
  'Demo Softworks Private Limited',
  'Demo Softworks',
  'AAACD1234E',
  'DELD12345F',
  'admin@demo-softworks.test',
  4
);

insert into company_settings (company_id, pf_establishment_code, esi_registration_number, payroll_cycle_start_day, salary_payment_day)
values (
  '00000000-0000-0000-0000-000000000001',
  'DEMO0001234000',
  '11000111222000111',
  1,
  1
);

insert into locations (company_id, name, state, city) values
  ('00000000-0000-0000-0000-000000000001', 'Bengaluru HQ', 'Karnataka', 'Bengaluru'),
  ('00000000-0000-0000-0000-000000000001', 'Gurugram Office', 'Haryana', 'Gurugram');

insert into departments (company_id, name, code) values
  ('00000000-0000-0000-0000-000000000001', 'Engineering', 'ENG'),
  ('00000000-0000-0000-0000-000000000001', 'Human Resources', 'HR'),
  ('00000000-0000-0000-0000-000000000001', 'Finance', 'FIN');

insert into designations (company_id, name, code) values
  ('00000000-0000-0000-0000-000000000001', 'Software Engineer', 'SE'),
  ('00000000-0000-0000-0000-000000000001', 'HR Manager', 'HRM'),
  ('00000000-0000-0000-0000-000000000001', 'Finance Analyst', 'FA');

insert into cost_centers (company_id, name, code) values
  ('00000000-0000-0000-0000-000000000001', 'Engineering - Core', 'CC-ENG-01');

-- NOTE: no auth.users / user_profiles / company_memberships rows are seeded
-- here because auth.users must be created via Supabase Auth (sign-up or the
-- Admin API), not direct SQL insert. After creating your first user through
-- the app, promote them with:
--   update user_profiles set is_super_admin = true where email = 'you@example.com';
-- or insert a company_memberships row with the 'company_admin' role.
