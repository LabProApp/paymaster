-- Phase 3: seed two global (company_id null) illustrative tax years.
-- These are compiled from public reporting on Finance Act 2025 / Budget
-- 2025-26 as of December 2025 and are NOT a substitute for the Gazette
-- notification / Finance Act text. Both rows are inserted as 'draft' and
-- must be reviewed and explicitly marked 'reviewed' or 'active' by a
-- qualified payroll/tax professional before any payroll run relies on them
-- (enforced at the application layer, not just by convention).
--
-- FY 2026-27 is the first year under the Income-tax Act, 2025 (effective
-- 1 April 2026, repealing the Income-tax Act, 1961). Public statements
-- describe it as revenue-neutral with unchanged slabs/rates, so this seed
-- mirrors FY 2025-26's figures for FY 2026-27 — but that claim itself must
-- be checked against the Act's notified Schedule before relying on it.

do $$
declare
  v_year_2526 uuid;
  v_year_2627 uuid;
  v_old_2526 uuid;
  v_new_2526 uuid;
  v_old_2627 uuid;
  v_new_2627 uuid;
begin

insert into tax_years (company_id, financial_year, assessment_year, governing_act, status, source_reference, notes)
values (
  null, '2025-26', '2026-27', 'income_tax_act_1961', 'draft',
  'Compiled from public reporting (Business Today, Motilal Oswal, Angel One, Bajaj Finserv coverage of Budget 2025) as of Dec 2025; verify against the Finance Act, 2025 / CBDT notification before use.',
  'Last financial year under the Income-tax Act, 1961 before its repeal effective 1 April 2026.'
) returning id into v_year_2526;

insert into tax_years (company_id, financial_year, assessment_year, governing_act, status, source_reference, notes)
values (
  null, '2026-27', null, 'income_tax_act_2025', 'draft',
  'Slabs mirrored from FY 2025-26 on the basis of public statements that the Income-tax Act, 2025 is revenue-neutral with unchanged rates (Business Today, Feb 2026 Budget coverage). NOT independently verified against the Act''s notified Schedule — treat as a placeholder, not a reviewed figure.',
  'First financial year under the Income-tax Act, 2025, which replaces the "previous year"/"assessment year" distinction with a single "tax year".'
) returning id into v_year_2627;

-- FY 2025-26: old regime
insert into tax_regime_configs (tax_year_id, regime, standard_deduction, rebate_income_limit, rebate_max_amount, cess_percent, is_default_regime, notes)
values (v_year_2526, 'old', 50000, 500000, 12500, 4, false, 'Optional regime; must be explicitly elected.')
returning id into v_old_2526;

insert into tax_slabs (tax_regime_config_id, slab_order, income_from, income_to, rate_percent) values
  (v_old_2526, 1, 0, 250000, 0),
  (v_old_2526, 2, 250000, 500000, 5),
  (v_old_2526, 3, 500000, 1000000, 20),
  (v_old_2526, 4, 1000000, null, 30);

insert into tax_surcharge_brackets (tax_regime_config_id, income_threshold, surcharge_percent) values
  (v_old_2526, 5000000, 10),
  (v_old_2526, 10000000, 15),
  (v_old_2526, 20000000, 25),
  (v_old_2526, 50000000, 37);

-- FY 2025-26: new regime (section 115BAC, default)
insert into tax_regime_configs (tax_year_id, regime, standard_deduction, rebate_income_limit, rebate_max_amount, cess_percent, is_default_regime, notes)
values (v_year_2526, 'new', 75000, 1200000, 60000, 4, true, 'Default regime under section 115BAC unless the employee opts for the old regime.')
returning id into v_new_2526;

insert into tax_slabs (tax_regime_config_id, slab_order, income_from, income_to, rate_percent) values
  (v_new_2526, 1, 0, 400000, 0),
  (v_new_2526, 2, 400000, 800000, 5),
  (v_new_2526, 3, 800000, 1200000, 10),
  (v_new_2526, 4, 1200000, 1600000, 15),
  (v_new_2526, 5, 1600000, 2000000, 20),
  (v_new_2526, 6, 2000000, 2400000, 25),
  (v_new_2526, 7, 2400000, null, 30);

insert into tax_surcharge_brackets (tax_regime_config_id, income_threshold, surcharge_percent) values
  (v_new_2526, 5000000, 10),
  (v_new_2526, 10000000, 15),
  (v_new_2526, 20000000, 25);

-- FY 2026-27: mirrored (see caveat above)
insert into tax_regime_configs (tax_year_id, regime, standard_deduction, rebate_income_limit, rebate_max_amount, cess_percent, is_default_regime, notes)
values (v_year_2627, 'old', 50000, 500000, 12500, 4, false, 'Mirrored from FY 2025-26 — unverified for FY 2026-27 / Income-tax Act, 2025.')
returning id into v_old_2627;

insert into tax_slabs (tax_regime_config_id, slab_order, income_from, income_to, rate_percent) values
  (v_old_2627, 1, 0, 250000, 0),
  (v_old_2627, 2, 250000, 500000, 5),
  (v_old_2627, 3, 500000, 1000000, 20),
  (v_old_2627, 4, 1000000, null, 30);

insert into tax_surcharge_brackets (tax_regime_config_id, income_threshold, surcharge_percent) values
  (v_old_2627, 5000000, 10),
  (v_old_2627, 10000000, 15),
  (v_old_2627, 20000000, 25),
  (v_old_2627, 50000000, 37);

insert into tax_regime_configs (tax_year_id, regime, standard_deduction, rebate_income_limit, rebate_max_amount, cess_percent, is_default_regime, notes)
values (v_year_2627, 'new', 75000, 1200000, 60000, 4, true, 'Mirrored from FY 2025-26 — unverified for FY 2026-27 / Income-tax Act, 2025.')
returning id into v_new_2627;

insert into tax_slabs (tax_regime_config_id, slab_order, income_from, income_to, rate_percent) values
  (v_new_2627, 1, 0, 400000, 0),
  (v_new_2627, 2, 400000, 800000, 5),
  (v_new_2627, 3, 800000, 1200000, 10),
  (v_new_2627, 4, 1200000, 1600000, 15),
  (v_new_2627, 5, 1600000, 2000000, 20),
  (v_new_2627, 6, 2000000, 2400000, 25),
  (v_new_2627, 7, 2400000, null, 30);

insert into tax_surcharge_brackets (tax_regime_config_id, income_threshold, surcharge_percent) values
  (v_new_2627, 5000000, 10),
  (v_new_2627, 10000000, 15),
  (v_new_2627, 20000000, 25);

end $$;
