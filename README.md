# PayMaster

Indian employee payroll, compensation management, income tax estimation, employee self-service,
and payroll reporting. Built with Next.js (App Router) + TypeScript, Tailwind, and Supabase.

**Status: Phase 1 (Foundation) only.** Authentication, role-based access, company setup, and
employee management are implemented and working. Compensation/payroll, the tax engine, ITR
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

## What's intentionally not built yet

- Salary components, salary structures, CTC/gross/net calculation engine.
- Monthly payroll processing, approvals, payslip PDFs.
- Indian income tax/TDS engine, old vs. new regime comparison, forecasting.
- Investment declarations, document upload/review workflow.
- ITR-1/2/3/4 planning module.
- Excel exports, admin reporting dashboards beyond employee counts.
- Transactional email (Google SMTP) — Supabase's own auth emails (invite, password reset) work,
  but no custom branded emails are sent yet.
- MFA, column-level encryption for PAN/bank fields (currently rely on Supabase's at-rest disk
  encryption plus RLS + UI masking), rate limiting on auth routes.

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

No automated tests exist yet for Phase 1 (it's CRUD + auth wiring with no calculation logic to
verify). Phase 2 (salary structures, proration, CTC math) is where meaningful unit tests on
calculation logic will be added, per the project's testing requirements.

## Phase roadmap

1. **Foundation** (this phase) — auth, RBAC, company/employee management, dashboard shell.
2. **Compensation & Payroll** — salary components/structures, salary assignments, monthly payroll
   processing, approvals, payslip PDFs.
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
