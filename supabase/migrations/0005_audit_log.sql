-- Phase 1: audit log. company_id is nullable to allow logging super-admin
-- and pre-company actions (e.g. company creation itself).

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete set null,
  actor_user_id uuid references user_profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);

create index audit_logs_company_idx on audit_logs (company_id, created_at desc);
create index audit_logs_entity_idx on audit_logs (entity_type, entity_id);

comment on table audit_logs is
  'Append-only. Never store passwords, reset tokens, or full bank account numbers in before/after payloads.';
