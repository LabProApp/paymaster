-- Phase 6: LTA exemption claims, and optional overrides for the
-- auto-computed Basic+DA / HRA-received figures shown on the HRA claim
-- form (e.g. for an employee who changed salary structure mid-year, where
-- the current assignment alone doesn't reflect the full-year figure).

alter table employee_hra_claims
  add column basic_da_annual_override numeric(12, 2),
  add column hra_received_annual_override numeric(12, 2);

comment on column employee_hra_claims.basic_da_annual_override is
  'Null means use the value computed live from the employee''s current salary assignment; set to override (e.g. mid-year structure change).';
comment on column employee_hra_claims.hra_received_annual_override is
  'Null means use the value computed live from the employee''s current salary assignment; set to override (e.g. mid-year structure change).';

create table employee_lta_claims (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  financial_year text not null,
  amount_spent_annual numeric(12, 2) not null check (amount_spent_annual >= 0),
  travel_details text,
  status declaration_status not null default 'draft',
  reviewer_id uuid references user_profiles(id),
  reviewer_comments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, financial_year)
);

comment on table employee_lta_claims is
  'Section 10(5) LTA exemption claim. Exemption is limited to the lower of amount actually spent on eligible travel and any LTA salary component the employer actually pays; without an LTA component to validate against, the claimed amount is flagged for manual review rather than auto-exempted. The block-year rule (2 journeys per 4-calendar-year block) is not validated by this application.';

alter table employee_lta_claims enable row level security;

create policy employee_lta_claims_select_self on employee_lta_claims for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_lta_claims.employee_id and e.user_id = auth.uid()));
create policy employee_lta_claims_select_staff on employee_lta_claims for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_lta_claims.employee_id and public.has_company_permission(e.company_id, 'declarations.review')));
create policy employee_lta_claims_write_self on employee_lta_claims for all to authenticated
  using (exists (select 1 from employees e where e.id = employee_lta_claims.employee_id and e.user_id = auth.uid()))
  with check (exists (select 1 from employees e where e.id = employee_lta_claims.employee_id and e.user_id = auth.uid()));
create policy employee_lta_claims_update_staff on employee_lta_claims for update to authenticated
  using (exists (select 1 from employees e where e.id = employee_lta_claims.employee_id and public.has_company_permission(e.company_id, 'declarations.review')))
  with check (exists (select 1 from employees e where e.id = employee_lta_claims.employee_id and public.has_company_permission(e.company_id, 'declarations.review')));
