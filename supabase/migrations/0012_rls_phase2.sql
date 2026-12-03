-- Phase 2: RLS for compensation and payroll tables.

alter table salary_components enable row level security;
alter table salary_structure_templates enable row level security;
alter table salary_structure_template_components enable row level security;
alter table employee_salary_assignments enable row level security;
alter table payroll_runs enable row level security;
alter table payroll_approvals enable row level security;
alter table payroll_run_employees enable row level security;
alter table payroll_run_adjustments enable row level security;

create policy salary_components_select on salary_components for select to authenticated
  using (public.has_company_permission(company_id, 'compensation.view'));
create policy salary_components_write on salary_components for all to authenticated
  using (public.has_company_permission(company_id, 'compensation.manage'))
  with check (public.has_company_permission(company_id, 'compensation.manage'));

create policy salary_structure_templates_select on salary_structure_templates for select to authenticated
  using (public.has_company_permission(company_id, 'compensation.view'));
create policy salary_structure_templates_write on salary_structure_templates for all to authenticated
  using (public.has_company_permission(company_id, 'compensation.manage'))
  with check (public.has_company_permission(company_id, 'compensation.manage'));

create policy salary_structure_template_components_select on salary_structure_template_components for select to authenticated
  using (
    exists (
      select 1 from salary_structure_templates t
      where t.id = salary_structure_template_components.template_id
        and public.has_company_permission(t.company_id, 'compensation.view')
    )
  );
create policy salary_structure_template_components_write on salary_structure_template_components for all to authenticated
  using (
    exists (
      select 1 from salary_structure_templates t
      where t.id = salary_structure_template_components.template_id
        and public.has_company_permission(t.company_id, 'compensation.manage')
    )
  )
  with check (
    exists (
      select 1 from salary_structure_templates t
      where t.id = salary_structure_template_components.template_id
        and public.has_company_permission(t.company_id, 'compensation.manage')
    )
  );

-- employee_salary_assignments: staff with compensation.view/manage, or the
-- employee viewing their own current and historical assignments.
create policy employee_salary_assignments_select_staff on employee_salary_assignments for select to authenticated
  using (
    exists (
      select 1 from employees e
      where e.id = employee_salary_assignments.employee_id
        and public.has_company_permission(e.company_id, 'compensation.view')
    )
  );
create policy employee_salary_assignments_select_self on employee_salary_assignments for select to authenticated
  using (
    exists (select 1 from employees e where e.id = employee_salary_assignments.employee_id and e.user_id = auth.uid())
  );
create policy employee_salary_assignments_write on employee_salary_assignments for all to authenticated
  using (
    exists (
      select 1 from employees e
      where e.id = employee_salary_assignments.employee_id
        and public.has_company_permission(e.company_id, 'compensation.manage')
    )
  )
  with check (
    exists (
      select 1 from employees e
      where e.id = employee_salary_assignments.employee_id
        and public.has_company_permission(e.company_id, 'compensation.manage')
    )
  );

-- payroll_runs
create policy payroll_runs_select on payroll_runs for select to authenticated
  using (public.has_company_permission(company_id, 'payroll.view'));
create policy payroll_runs_insert on payroll_runs for insert to authenticated
  with check (public.has_company_permission(company_id, 'payroll.process'));
create policy payroll_runs_update on payroll_runs for update to authenticated
  using (public.has_company_permission(company_id, 'payroll.process') or public.has_company_permission(company_id, 'payroll.approve'))
  with check (public.has_company_permission(company_id, 'payroll.process') or public.has_company_permission(company_id, 'payroll.approve'));

create policy payroll_approvals_select on payroll_approvals for select to authenticated
  using (
    exists (select 1 from payroll_runs r where r.id = payroll_approvals.payroll_run_id and public.has_company_permission(r.company_id, 'payroll.view'))
  );
create policy payroll_approvals_insert on payroll_approvals for insert to authenticated
  with check (
    exists (
      select 1 from payroll_runs r where r.id = payroll_approvals.payroll_run_id
        and (public.has_company_permission(r.company_id, 'payroll.process') or public.has_company_permission(r.company_id, 'payroll.approve'))
    )
  );

-- payroll_run_employees: staff with payroll.view, or the employee for their own row.
create policy payroll_run_employees_select_staff on payroll_run_employees for select to authenticated
  using (
    exists (select 1 from payroll_runs r where r.id = payroll_run_employees.payroll_run_id and public.has_company_permission(r.company_id, 'payroll.view'))
  );
create policy payroll_run_employees_select_self on payroll_run_employees for select to authenticated
  using (
    exists (select 1 from employees e where e.id = payroll_run_employees.employee_id and e.user_id = auth.uid())
    and exists (select 1 from payroll_runs r where r.id = payroll_run_employees.payroll_run_id and r.status in ('finalized', 'paid'))
  );
create policy payroll_run_employees_write on payroll_run_employees for all to authenticated
  using (
    exists (select 1 from payroll_runs r where r.id = payroll_run_employees.payroll_run_id and public.has_company_permission(r.company_id, 'payroll.process'))
  )
  with check (
    exists (select 1 from payroll_runs r where r.id = payroll_run_employees.payroll_run_id and public.has_company_permission(r.company_id, 'payroll.process'))
  );

create policy payroll_run_adjustments_select on payroll_run_adjustments for select to authenticated
  using (
    exists (select 1 from payroll_runs r where r.id = payroll_run_adjustments.payroll_run_id and public.has_company_permission(r.company_id, 'payroll.view'))
  );
create policy payroll_run_adjustments_write on payroll_run_adjustments for all to authenticated
  using (
    exists (select 1 from payroll_runs r where r.id = payroll_run_adjustments.payroll_run_id and public.has_company_permission(r.company_id, 'payroll.process'))
  )
  with check (
    exists (select 1 from payroll_runs r where r.id = payroll_run_adjustments.payroll_run_id and public.has_company_permission(r.company_id, 'payroll.process'))
  );
