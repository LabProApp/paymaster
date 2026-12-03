# PayMaster

Indian employee payroll, compensation management, income tax estimation, employee self-service,
and payroll reporting. Built with Next.js (App Router) + TypeScript, Tailwind, and Supabase.

**Status: Phases 1–2 implemented (Foundation, Compensation & Payroll).** Auth/RBAC/company/employee
management and salary structures/payroll processing/payslips are working. The tax engine, ITR
planning, reporting, and email notifications are **not yet built** — see "Phase roadmap" below.
Do not use this for real payroll or tax calculations yet.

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

## What's intentionally not built yet

- Indian income tax/TDS engine, old vs. new regime comparison, forecasting.
- Investment declarations, document upload/review workflow.
- ITR-1/2/3/4 planning module.
- Excel exports, admin reporting dashboards beyond employee counts.
- Transactional email (Google SMTP) — Supabase's own auth emails (invite, password reset) work,
  but no custom branded emails are sent yet.
- MFA, column-level encryption for PAN/bank fields (currently rely on Supabase's at-rest disk
  encryption plus RLS + UI masking), rate limiting on auth routes.
- Attendance/leave import — paid days default to the full month (clipped for joining/exit) and are
  manually editable per employee per run; there is no LOP/attendance system integration.
- TDS is not yet deducted during payroll calculation (`tds_amount` is stored as 0) — it is wired in
  once the tax engine (Phase 3) exists.
- Payslips are generated on demand from the database snapshot, not pre-rendered and stored in
  Supabase Storage; there is no bulk "generate all payslips" export yet (Phase 4 reporting item).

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
`SUPABASE_SERVICE_ROLE_KEY` from step 2. Leave the SMTP variables for Phase 4.

### 6. Run the app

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

## Google SMTP setup (Phase 4, not yet wired into the app)

When the email module is built, transactional mail will use Google SMTP:

- **Google Workspace**: enable 2-Step Verification on the sending account, then create an
  [App Password](https://support.google.com/accounts/answer/185833) and use `smtp.gmail.com:465`
  with that app password. OAuth2 (XOAUTH2) is the more robust alternative for production and will
  be documented when the email module ships.
- Never commit SMTP credentials; they go in `.env.local` / your hosting provider's secret manager,
  matching the placeholders already in `.env.example`.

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

Run `npm test` (Vitest). Phase 2 added unit tests for the calculation engine
(`src/lib/payroll/calculation.test.ts`), period/proration math (`src/lib/payroll/period.test.ts`),
and payslip amount-in-words formatting (`src/lib/pdf/number-to-words.test.ts`) — each checked
against independently computed expected values (e.g. BASIC/HRA/employer-PF/balancing-component
math worked out by hand), not just against the implementation's own logic. Phase 1 has no
calculation logic to test (it's CRUD + auth wiring).

## Phase roadmap

1. **Foundation** — auth, RBAC, company/employee management, dashboard shell. ✅
2. **Compensation & Payroll** — salary components/structures, salary assignments, monthly payroll
   processing, approvals, payslip PDFs. ✅
3. **Tax & Declarations** — year-specific tax configuration, annual tax estimation/forecasts, old
   vs. new regime comparison, employee declarations and document review.
4. **Reporting & Enhancements** — Excel exports, email notifications, audit log UI, ITR planning.
5. **Hardening** — security review, RLS/access-control testing, calculation verification,
   performance, deployment docs.

## Before using this with real employee data

This is a foundation only. Before any tax year's rules are enabled for actual payroll, the
applicable Indian income tax law and official guidance for that year must be verified by a
qualified payroll or tax professional, and tax/statutory rule configuration must stay in draft
status until reviewed. No tax engine exists yet in this phase to review.
