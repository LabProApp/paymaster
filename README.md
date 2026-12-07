# PayMaster

Indian employee payroll, compensation management, income tax estimation, employee self-service,
and payroll reporting. Built with Next.js (App Router) + TypeScript, Tailwind, and Supabase.

**Status: Phases 1–5 implemented (Foundation; Compensation & Payroll; Tax & Declarations;
Reporting & Enhancements; Hardening).** Auth/RBAC/company/employee management, salary
structures/payroll processing/payslips, the tax estimation engine with declarations, Excel
reporting, transactional email, the audit log viewer, and an indicative ITR planning tool are all
working, and have been through the Phase 5 security/RLS/calculation review (see "Phase 5 — security
review" below). See "What's intentionally not built yet" and "Before using this with real employee
data" — the tax engine in particular has documented, deliberate limitations (surcharge marginal
relief, loss set-off) and all seeded tax rules remain in **draft** status until a qualified
professional reviews them. **This review was performed by an AI coding assistant, not a licensed
security auditor or chartered accountant — it does not substitute for either before production use
with real payroll or tax data.**

## Phase 1 — what's implemented

- Email/password and Google sign-in via Supabase Auth, with session refresh middleware.
- Forgot/reset password flow.
- Role-based access control: `super_admin` (global), and per-company `company_admin`,
  `payroll_admin`, `hr_user`, `approver`, `employee` roles backed by a `roles`/`permissions`/
  `role_permissions` schema (not hardcoded, so new roles can be added via SQL without code changes).
- Multi-company data isolation enforced via Postgres Row Level Security — every tenant table is
  scoped by `company_id` and policies are checked at the database layer, not just in the UI.
- Company creation (super admin) and company profile / statutory settings admin pages.
- Organization structure: departments, designations, locations, cost centers (add/deactivate).
- Employee management: add, list (search + pagination), view, deactivate/reactivate. Sensitive
  fields (PAN, bank account, mobile) are masked in the UI.
- User invitations (Supabase Admin API) with a separate `invited` → `active` membership state —
  no user gets admin or company access just by signing up.
- Employee self-service shell (`/me`) linked to the employee's own record by `user_id`.
- Audit log table and inserts for employee creation, status changes, company creation, and invites.

## Phase 2 — what's implemented

- Configurable salary component catalog (earning/deduction/reimbursement/benefit/employer
  contribution/provision), with fixed, percentage-of-CTC, percentage-of-basic, and
  CTC-balancing calculation types, min/max clamps, and gross/CTC/take-home/taxable/proratable flags.
  A "load default set" action seeds a common Basic/HRA/Special Allowance/PF starter catalog.
- Salary structure templates: pick components, override amounts per template, designate one
  balancing component, and preview the full CTC → monthly/annual breakup before assigning it to
  anyone (`src/lib/payroll/calculation.ts`, unit-tested independently of the UI).
- Effective-dated employee salary assignments (structure + annual CTC), closing out the prior
  assignment automatically when a revision is recorded.
- Monthly payroll runs with a fixed lifecycle: draft → calculated → submitted → approved →
  finalized → paid (or cancelled), each transition logged to `payroll_approvals`. Finalized/paid
  runs are immutable — recalculation and edits are refused once a run passes that point.
- Per-employee proration for mid-month joining/exit (days clipped to the period), editable paid
  days per employee, and one-time adjustments (bonus, reimbursement, loan recovery) added before
  calculating.
- Payslip PDF generation (`@react-pdf/renderer`) served on demand from a finalized/paid run's
  snapshot, gated by the same RLS policy an admin or the employee themselves would need to satisfy
  to see the underlying data — no separate authorization logic in the PDF route.
- Employee self-service payslip list with PDF downloads.

## Phase 3 — what's implemented

- Versioned, source-referenced tax configuration: `tax_years` (status `draft` → `reviewed` →
  `active` → `archived`, global or company-specific override) with per-regime (`old`/`new`)
  standard deduction, Section 87A rebate limit/amount, cess %, slabs, and surcharge brackets.
  Every seeded tax year carries a `source_reference` (dated official source URL) and starts in
  `draft`; only a super admin can promote a year to `reviewed`/`active`, and employee-facing
  estimates only ever use `reviewed`/`active` years (`src/lib/tax/loaders.ts`).
- Seeded FY2025-26 (Income-tax Act, 1961) and an FY2026-27 placeholder flagged as governed by the
  Income-tax Act, 2025 — both seeded as **draft**, neither usable until reviewed.
- Tax calculation engine (`src/lib/tax/calculation.ts`, independently unit-tested against
  hand-computed figures including the ₹12L new-regime rebate cliff and a least-of-three HRA
  exemption): progressive slab tax, Section 87A rebate, Section 10(13A) HRA exemption, simplified
  Chapter VI-A caps (80C/80CCD1B/80D/80E/80G/80TTA).
- **Explicitly unsupported and flagged, not silently approximated:** surcharge marginal relief
  (any non-zero surcharge sets `requiresManualReview: true` and is shown as a warning, not folded
  into a false "final" number); inter-head loss set-off/carry-forward (a declared loss is excluded
  from the estimate and flagged); age-based or donee-type variation in Chapter VI-A caps.
- Employee declarations: Chapter VI-A section declarations, HRA claims, other income, prior
  employer income/TDS, and a payroll TDS regime preference — each with admin review
  (approve/reject/needs-correction) and reviewer comments.
- "My Tax Summary" page: old vs. new regime side-by-side estimate for the current financial year,
  using the employee's live salary structure, approved declarations, and prior employer income.

## Phase 4 — what's implemented

- Excel exports (`exceljs`) with **formula-injection protection**: any cell value starting with
  `=`, `+`, `-`, `@`, or a tab/carriage return is prefixed with `'` so it is always read back as
  text, never evaluated as a formula (`src/lib/reports/excel.ts`). Every export is written to
  `audit_logs` (`report.exported`, with report type and row count).
  - Payroll register and EPF/ESI/PT statutory contributions, per payroll run.
  - Salary register (current CTC/Basic/HRA/Gross per active employee, PAN/bank masked).
  - Declaration status, per financial year.
- Transactional email via Google SMTP (`src/lib/email/send.ts`, `nodemailer`): payroll-approval
  requests to approvers, payslip-available notices to employees on finalization, and
  declaration-reviewed notices. Silently no-ops (logs, doesn't throw) when SMTP env vars are
  absent, so local dev and CI never depend on a mail server. Supabase's own auth emails (invite,
  password reset) are unaffected and still work independently of this.
- Audit log viewer (`/audit-log`, company admin only) showing the most recent 200 actions for the
  active company.
- Indicative ITR-1/2/3/4 planning questionnaire (`/me/itr-planning`) — a simple rules-based
  suggestion only. It does not file returns, does not check eligibility exhaustively (e.g. it does
  not model asset/liability schedules, foreign income schedules, or ITR-4 turnover limits in
  detail), and always recommends professional confirmation for anything beyond the simplest case.

## What's intentionally not built yet

- TDS is not yet deducted during payroll calculation (`tds_amount` is stored as 0 in
  `payroll_run_employees`) — the annual tax estimate and the monthly payroll run are not yet
  linked; an admin currently has to deduct/true-up TDS as a manual adjustment.
- Document upload for declaration proofs (rent receipts, 80C proofs) — `proof_submitted` is a
  manually-set boolean, not a Supabase Storage upload + review workflow.
- Bank payment prep file, variance report, joiners/exits report, reimbursement report, F&F
  settlement report, and an all-employee annual tax forecast summary (reporting items from the
  original spec not yet built — only payroll register, salary register, statutory, and declaration
  status exports exist).
- MFA, column-level encryption for PAN/bank fields (currently rely on Supabase's at-rest disk
  encryption plus RLS + UI masking), rate limiting on auth routes.
- Attendance/leave import — paid days default to the full month (clipped for joining/exit) and are
  manually editable per employee per run; there is no LOP/attendance system integration.
- Payslips are generated on demand from the database snapshot, not pre-rendered and stored in
  Supabase Storage.
- Email templates are plain HTML with no branded layout/logo; OAuth2 (XOAUTH2) SMTP auth isn't
  wired up, only username/app-password auth.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4.
- Supabase: Postgres, Auth, (Storage not yet used — Phase 2+ for documents/payslips).
- Hand-built UI primitives in `src/components/ui/` in the shadcn/ui style (the `shadcn` CLI's
  registry fetch failed in this environment due to a TLS/proxy issue, so components were written
  by hand instead of generated — functionally equivalent, same file structure).
- `react-hook-form` + `zod` are installed for Phase 2+ forms; Phase 1 forms use native `<form>` +
  Server Actions with Zod validation server-side (see `src/lib/employees/schema.ts`).

## Local setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. In **Project Settings → API**, copy the Project URL, `anon` public key, and `service_role` key.
3. In **Authentication → URL Configuration**, set the Site URL to `http://localhost:3000` (and
   add your production URL later) and add `http://localhost:3000/auth/callback` as a redirect URL.
4. In **Authentication → Providers → Email**, make sure "Confirm email" is enabled.

### 3. Configure Google OAuth (optional but recommended)

1. In the [Google Cloud Console](https://console.cloud.google.com/), create an OAuth 2.0 Client ID
   (Web application).
2. Add `https://<your-project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI.
3. In Supabase **Authentication → Providers → Google**, paste the Client ID and Client Secret and
   enable the provider.

### 4. Apply the database schema

With the [Supabase CLI](https://supabase.com/docs/guides/cli) installed and linked to your project:

```bash
supabase link --project-ref your-project-ref
supabase db push          # applies supabase/migrations/*.sql in order
```

Or run each file in `supabase/migrations/` in order through the SQL Editor in the Supabase
dashboard if you don't want to install the CLI.

Optionally load demo data (fictitious company/org data only — no auth users):

```bash
psql "$DATABASE_URL" -f supabase/seed.sql
```

### 5. Environment variables

```bash
cp .env.example .env.local
```

Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` from step 2. Fill in the `SMTP_*` variables to enable transactional
email (see "Google SMTP setup" below) — leave them blank to run without email; `sendEmail()` just
no-ops.

### 6. Full demo dataset (optional)

Once `.env.local` is filled in and `supabase/seed.sql` has been applied, `npm run seed:demo`
populates every screen with realistic, clearly-fictitious data: 8 employees across 3
departments/2 locations, a shared salary structure, 4 payroll runs in different lifecycle states
(paid/finalized/pending approval), a confirmed login per employee, and a full set of tax
declarations/HRA/prior-employer data for one employee. It also promotes the seeded FY2025-26 and
FY2026-27 tax years to `active` — **for demo purposes only**; see "Before using this with real
employee data" before doing this against anything real. Uses the service role key directly (via
`tsx`, bypassing RLS and Next.js), so only ever run it against a dev/demo Supabase project.

The script refuses to run unless `ALLOW_DEMO_SEED=true` is set, as a guard against pointing a
production `.env.local` at it by mistake. You can also list production project refs (the
`xxxx.supabase.co` subdomain) in `SEED_BLOCKED_PROJECT_REFS` (comma-separated) to have the script
hard-refuse even with the flag set:

```bash
ALLOW_DEMO_SEED=true npm run seed:demo
```

It's idempotent-ish — re-running skips employees/components/templates that already exist, but
will create duplicate payroll runs if you've since changed a run's period. Safe to re-run on a
project that only this script has touched.

### 7. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sign up with email/password (or Google) to
create your first account, then promote yourself to super admin in the Supabase SQL Editor:

```sql
update user_profiles set is_super_admin = true where email = 'you@example.com';
```

Sign back in (or refresh) and you'll see a **Create a company** option on the dashboard. From
there you're a `company_admin` of that company and can add departments, locations, and employees,
and invite other users.

## Google SMTP setup

Transactional mail (`src/lib/email/send.ts`) uses plain SMTP, Google by default:

- **Google Workspace**: enable 2-Step Verification on the sending account, then create an
  [App Password](https://support.google.com/accounts/answer/185833) and use `smtp.gmail.com:465`
  with that app password as `SMTP_PASSWORD`. OAuth2 (XOAUTH2) is the more robust alternative for
  production but isn't wired up yet — see "What's intentionally not built yet".
- Never commit SMTP credentials; they go in `.env.local` / your hosting provider's secret manager,
  matching the placeholders already in `.env.example`.
- If `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASSWORD` are unset, `sendEmail()` returns
  `{ sent: false, reason: ... }` without throwing — invitations, payroll approvals, payslip
  finalization, and declaration review all continue to work without email configured.

## Database design notes

See `supabase/migrations/` for the full schema. Key decisions:

- **Multi-company from day one.** Every tenant table carries `company_id`; RLS policies call
  `SECURITY DEFINER` helper functions (`supabase/migrations/0007_rls_helpers.sql`) to check
  company membership and permissions without recursive policy evaluation.
- **Effective-dated settings.** `company_settings` uses `effective_from`/`effective_to` so
  historical payroll runs (Phase 2) can be recalculated against the rules that applied at the
  time, instead of today's rules.
- **No implicit privilege.** New sign-ups get a `user_profiles` row and nothing else. Admin access
  only comes from an explicit `company_memberships` row, which starts as `invited` and only
  becomes `active` once the invited user successfully authenticates (proving email ownership).
- **Append-only audit log.** `audit_logs` has no update/delete RLS policy, so rows are immutable
  once written.

## Testing

Run `npm test` (Vitest; 40 tests across 5 files as of Phase 4). Phase 2 added unit tests for the
calculation engine (`src/lib/payroll/calculation.test.ts`), period/proration math
(`src/lib/payroll/period.test.ts`), and payslip amount-in-words formatting
(`src/lib/pdf/number-to-words.test.ts`). Phase 3 added `src/lib/tax/calculation.test.ts` (slab tax,
87A rebate including the ₹12L cliff, surcharge-requires-review flag, Chapter VI-A caps, HRA
exemption). Phase 4 added `src/lib/tax/itr-eligibility.test.ts`. All are checked against
independently computed expected values (e.g. BASIC/HRA/employer-PF math and tax figures worked out
by hand), not just against the implementation's own logic. Phase 1 has no calculation logic to
test (it's CRUD + auth wiring).

## Phase 5 — security review

This was a code-and-config review (reading every RLS policy, re-running the full verification
loop, and tightening a few permission checks), not a penetration test and not a substitute for an
independent security audit before production use. Findings:

- **Export permissions tightened.** The payroll-register and declaration-status Excel exports
  originally allowed the `approver` role (which can view and approve payroll/declarations) to also
  export them. `reports.export` is a separate, narrower permission held only by `company_admin` and
  `payroll_admin` in the seeded role/permission matrix (`supabase/migrations/0002_core_tables.sql`).
  Both routes now check `["company_admin", "payroll_admin"]` to match — approvers can still view
  everything they need to approve a run, they just can't pull a spreadsheet of it.
- **RLS policy pass.** Re-read every policy across all 16 migrations for the three things most
  likely to go wrong in a multi-tenant RLS design: (1) a `using`/`with check` clause that's missing
  entirely (silently permissive under Postgres' default-deny, so this manifests as "nobody can do
  X", not a leak — none found uncaught); (2) a clause that accidentally allows cross-company access
  (every per-row policy here joins back to `company_id` via a `has_company_permission`/
  `is_company_member` `SECURITY DEFINER` call — no gaps found beyond the global/company-null
  `tax_years` case already fixed during Phase 3); (3) write policies broader than their matching
  select policy. No new issues found beyond the export-permission mismatch above.
- **Formula injection.** Verified `sanitizeCell()` (`src/lib/reports/excel.ts`) is applied to every
  cell in every report, not just string columns an author remembered to flag — it's a blanket pass
  over all values before they're written to the worksheet.
- **Sensitive data in exports.** The salary register report masks PAN and bank account number using
  the same helpers as the UI (`src/lib/employees/mask.ts`); no report includes the unmasked value.
- **PDF/report authorization.** The payslip PDF route and all four report routes run under the
  user's own session (never the service-role client), so Postgres RLS is the backstop even if an
  application-layer check were ever missed — confirmed by reading `createClient()`'s usage in each.
- **Email failure isolation.** `sendEmail()` never throws; a missing or misconfigured SMTP
  configuration, or a failed send, cannot block a declaration review, payroll submission/approval,
  or finalization from completing (verified by reading the call sites — none `await` a rejection
  into the main transaction, and `sendEmail` always resolves).
- **Not done, and still open** (see also "What's intentionally not built yet" throughout): no
  automated RLS policy test suite (e.g. pgTAP) exercising cross-tenant access attempts with real
  Postgres roles — the review above was a manual read of the policies, not an executed test; no
  dependency vulnerability scan (`npm audit`) was run as part of this pass; no load/performance
  testing; no column-level encryption for PAN/bank fields; no rate limiting on auth routes; no CSRF
  hardening review beyond what Next.js Server Actions provide by default.

### Deployment checklist

- Run every file in `supabase/migrations/` in order against a fresh Supabase project (or
  `supabase db push`), then confirm RLS is enabled on every table (`select relrowsecurity from
  pg_class where relname = '<table>'` or the Supabase dashboard's "RLS enabled" badge) before
  pointing any real user at it.
- Set `NEXT_PUBLIC_SITE_URL` to the real production URL (used in every email's links and in the
  OAuth/reset-password redirect).
- Set all `SMTP_*` variables for transactional email, or accept that approvers/employees won't be
  notified and will need to check the app directly.
- Never deploy `SUPABASE_SERVICE_ROLE_KEY` to anything client-reachable — it's used only in
  `src/lib/supabase/server.ts`'s `createServiceRoleClient()` for the admin invite flow, which must
  stay server-only.
- Run `npm run build` once in the target environment (Turbopack/Next.js compiles some things
  differently than local `npm run dev`) and smoke-test sign-up, company creation, an end-to-end
  payroll run, and a tax declaration before onboarding real employees.

### Tax/statutory review checklist for a qualified professional

Before any tax year is promoted out of `draft` (`/tax-config`, super admin only):

- [ ] Confirm whether the Income-tax Act, 1961, or the Income-tax Act, 2025, governs the financial
      year in question, and that `governing_act` on the `tax_years` row matches.
- [ ] Verify every slab boundary and rate in `tax_slabs` against the Finance Act / CBDT
      notification for that year, for both regimes.
- [ ] Verify the Section 87A rebate limit and amount in `tax_regime_configs`.
- [ ] Verify the standard deduction amount for both regimes.
- [ ] Decide how to handle surcharge marginal relief — this application computes surcharge but
      flags it `requiresManualReview: true` rather than applying marginal relief; confirm this is
      acceptable for your payroll process or that TDS is corrected manually when it applies.
- [ ] Confirm the simplified Chapter VI-A caps in `src/lib/tax/deduction-caps.ts` (flat limits, no
      age-based or donee-type variation) are acceptable, or extend them before relying on this for
      TDS.
- [ ] Confirm the HRA exemption formula (`computeHraExemption`) and its metro/non-metro percentage
      assumption match current guidance.
- [ ] Confirm loss set-off/carry-forward exclusion (losses are dropped from the estimate with a
      warning, never netted against other income) is acceptable for your estimate's purposes.
- [ ] Review the ITR planning questionnaire's output (`src/lib/tax/itr-eligibility.ts`) as
      indicative only; it is not a substitute for professional filing guidance.

## Phase roadmap

1. **Foundation** — auth, RBAC, company/employee management, dashboard shell. ✅
2. **Compensation & Payroll** — salary components/structures, salary assignments, monthly payroll
   processing, approvals, payslip PDFs. ✅
3. **Tax & Declarations** — year-specific tax configuration, annual tax estimation/forecasts, old
   vs. new regime comparison, employee declarations and document review. ✅
4. **Reporting & Enhancements** — Excel exports, email notifications, audit log UI, ITR planning. ✅
5. **Hardening** — security review, RLS/access-control testing, calculation verification,
   performance, deployment docs. ✅

## Before using this with real employee data

Before any tax year's rules are enabled for actual payroll, the applicable Indian income tax law
(Income-tax Act, 1961, or Income-tax Act, 2025, whichever governs that financial year) and official
guidance for that year must be verified by a qualified payroll or tax professional, including a
line-by-line check of every slab, rebate, surcharge, and deduction cap seeded in
`supabase/migrations/0016_seed_tax_years.sql` against the Finance Act / Gazette notification. Only
after that review should a super admin promote the tax year from `draft` to `reviewed`/`active`
(`/tax-config`) — `loadUsableTaxYear()` refuses to serve a `draft` year to any employee-facing
estimate. The known, deliberate gaps (surcharge marginal relief, loss set-off/carry-forward,
simplified Chapter VI-A caps) must also be understood and accepted, or implemented, before relying
on this for real TDS or payslip figures. The ITR planning tool is indicative only and never a
substitute for a return filed with professional guidance.
