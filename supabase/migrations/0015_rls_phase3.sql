-- Phase 3: RLS for tax configuration and declarations.

alter table tax_years enable row level security;
alter table tax_regime_configs enable row level security;
alter table tax_slabs enable row level security;
alter table tax_surcharge_brackets enable row level security;
alter table employee_tax_declarations enable row level security;
alter table employee_hra_claims enable row level security;
alter table employee_other_income enable row level security;
alter table employee_prior_employer_income enable row level security;
alter table employee_regime_preferences enable row level security;

-- tax_years: global rows (company_id is null) are readable by any
-- authenticated user (they're reference data, not tenant data); company
-- overrides are scoped normally. Only a company_admin (or super admin) can
-- create/edit tax configuration for their company.
create policy tax_years_select on tax_years for select to authenticated
  using (company_id is null or public.is_company_member(company_id));
-- Global reference rows (company_id is null) are a statement about whether
-- the seeded figures match the law, which is company-independent, so only a
-- super admin may review/promote them. Company-scoped override rows are
-- managed by that company's admin.
create policy tax_years_write on tax_years for all to authenticated
  using (
    (company_id is null and public.is_super_admin())
    or (company_id is not null and public.has_company_permission(company_id, 'company.manage'))
  )
  with check (
    (company_id is null and public.is_super_admin())
    or (company_id is not null and public.has_company_permission(company_id, 'company.manage'))
  );

create policy tax_regime_configs_select on tax_regime_configs for select to authenticated
  using (
    exists (
      select 1 from tax_years y where y.id = tax_regime_configs.tax_year_id
        and (y.company_id is null or public.is_company_member(y.company_id))
    )
  );
create policy tax_regime_configs_write on tax_regime_configs for all to authenticated
  using (
    exists (
      select 1 from tax_years y where y.id = tax_regime_configs.tax_year_id
        and y.company_id is not null and public.has_company_permission(y.company_id, 'company.manage')
    )
  )
  with check (
    exists (
      select 1 from tax_years y where y.id = tax_regime_configs.tax_year_id
        and y.company_id is not null and public.has_company_permission(y.company_id, 'company.manage')
    )
  );

create policy tax_slabs_select on tax_slabs for select to authenticated
  using (
    exists (
      select 1 from tax_regime_configs c join tax_years y on y.id = c.tax_year_id
      where c.id = tax_slabs.tax_regime_config_id and (y.company_id is null or public.is_company_member(y.company_id))
    )
  );
create policy tax_slabs_write on tax_slabs for all to authenticated
  using (
    exists (
      select 1 from tax_regime_configs c join tax_years y on y.id = c.tax_year_id
      where c.id = tax_slabs.tax_regime_config_id and y.company_id is not null
        and public.has_company_permission(y.company_id, 'company.manage')
    )
  )
  with check (
    exists (
      select 1 from tax_regime_configs c join tax_years y on y.id = c.tax_year_id
      where c.id = tax_slabs.tax_regime_config_id and y.company_id is not null
        and public.has_company_permission(y.company_id, 'company.manage')
    )
  );

create policy tax_surcharge_brackets_select on tax_surcharge_brackets for select to authenticated
  using (
    exists (
      select 1 from tax_regime_configs c join tax_years y on y.id = c.tax_year_id
      where c.id = tax_surcharge_brackets.tax_regime_config_id and (y.company_id is null or public.is_company_member(y.company_id))
    )
  );
create policy tax_surcharge_brackets_write on tax_surcharge_brackets for all to authenticated
  using (
    exists (
      select 1 from tax_regime_configs c join tax_years y on y.id = c.tax_year_id
      where c.id = tax_surcharge_brackets.tax_regime_config_id and y.company_id is not null
        and public.has_company_permission(y.company_id, 'company.manage')
    )
  )
  with check (
    exists (
      select 1 from tax_regime_configs c join tax_years y on y.id = c.tax_year_id
      where c.id = tax_surcharge_brackets.tax_regime_config_id and y.company_id is not null
        and public.has_company_permission(y.company_id, 'company.manage')
    )
  );

-- Employee declarations: the employee manages their own rows; HR/payroll
-- with declarations.review can see and review (but not fabricate) them.
create policy employee_tax_declarations_select_self on employee_tax_declarations for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_tax_declarations.employee_id and e.user_id = auth.uid()));
create policy employee_tax_declarations_select_staff on employee_tax_declarations for select to authenticated
  using (
    exists (
      select 1 from employees e where e.id = employee_tax_declarations.employee_id
        and public.has_company_permission(e.company_id, 'declarations.review')
    )
  );
create policy employee_tax_declarations_write_self on employee_tax_declarations for insert to authenticated
  with check (exists (select 1 from employees e where e.id = employee_tax_declarations.employee_id and e.user_id = auth.uid()));
create policy employee_tax_declarations_update_self on employee_tax_declarations for update to authenticated
  using (
    exists (select 1 from employees e where e.id = employee_tax_declarations.employee_id and e.user_id = auth.uid())
    and status in ('draft', 'needs_correction')
  )
  with check (exists (select 1 from employees e where e.id = employee_tax_declarations.employee_id and e.user_id = auth.uid()));
create policy employee_tax_declarations_update_staff on employee_tax_declarations for update to authenticated
  using (
    exists (
      select 1 from employees e where e.id = employee_tax_declarations.employee_id
        and public.has_company_permission(e.company_id, 'declarations.review')
    )
  )
  with check (
    exists (
      select 1 from employees e where e.id = employee_tax_declarations.employee_id
        and public.has_company_permission(e.company_id, 'declarations.review')
    )
  );

-- Same self/staff pattern for HRA claims, other income, prior employer income, and regime preference.
create policy employee_hra_claims_select_self on employee_hra_claims for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_hra_claims.employee_id and e.user_id = auth.uid()));
create policy employee_hra_claims_select_staff on employee_hra_claims for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_hra_claims.employee_id and public.has_company_permission(e.company_id, 'declarations.review')));
create policy employee_hra_claims_write_self on employee_hra_claims for all to authenticated
  using (exists (select 1 from employees e where e.id = employee_hra_claims.employee_id and e.user_id = auth.uid()))
  with check (exists (select 1 from employees e where e.id = employee_hra_claims.employee_id and e.user_id = auth.uid()));
create policy employee_hra_claims_update_staff on employee_hra_claims for update to authenticated
  using (exists (select 1 from employees e where e.id = employee_hra_claims.employee_id and public.has_company_permission(e.company_id, 'declarations.review')))
  with check (exists (select 1 from employees e where e.id = employee_hra_claims.employee_id and public.has_company_permission(e.company_id, 'declarations.review')));

create policy employee_other_income_select_self on employee_other_income for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_other_income.employee_id and e.user_id = auth.uid()));
create policy employee_other_income_select_staff on employee_other_income for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_other_income.employee_id and public.has_company_permission(e.company_id, 'declarations.review')));
create policy employee_other_income_write_self on employee_other_income for all to authenticated
  using (exists (select 1 from employees e where e.id = employee_other_income.employee_id and e.user_id = auth.uid()))
  with check (exists (select 1 from employees e where e.id = employee_other_income.employee_id and e.user_id = auth.uid()));

create policy employee_prior_employer_income_select_self on employee_prior_employer_income for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_prior_employer_income.employee_id and e.user_id = auth.uid()));
create policy employee_prior_employer_income_select_staff on employee_prior_employer_income for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_prior_employer_income.employee_id and public.has_company_permission(e.company_id, 'declarations.review')));
create policy employee_prior_employer_income_write_self on employee_prior_employer_income for all to authenticated
  using (exists (select 1 from employees e where e.id = employee_prior_employer_income.employee_id and e.user_id = auth.uid()))
  with check (exists (select 1 from employees e where e.id = employee_prior_employer_income.employee_id and e.user_id = auth.uid()));

create policy employee_regime_preferences_select_self on employee_regime_preferences for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_regime_preferences.employee_id and e.user_id = auth.uid()));
create policy employee_regime_preferences_select_staff on employee_regime_preferences for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_regime_preferences.employee_id and public.has_company_permission(e.company_id, 'payroll.view')));
create policy employee_regime_preferences_write_self on employee_regime_preferences for all to authenticated
  using (exists (select 1 from employees e where e.id = employee_regime_preferences.employee_id and e.user_id = auth.uid()))
  with check (exists (select 1 from employees e where e.id = employee_regime_preferences.employee_id and e.user_id = auth.uid()));
