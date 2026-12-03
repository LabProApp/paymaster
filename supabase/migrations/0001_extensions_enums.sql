-- Phase 1: extensions and shared enum types.

create extension if not exists "pgcrypto"; -- gen_random_uuid()
create extension if not exists "citext"; -- case-insensitive email matching

create type employment_type as enum (
  'full_time',
  'part_time',
  'contract',
  'intern',
  'consultant'
);

create type employee_status as enum (
  'active',
  'on_leave',
  'resigned',
  'terminated',
  'separated',
  'inactive'
);

create type membership_status as enum (
  'invited',
  'active',
  'suspended',
  'revoked'
);

create type approval_status as enum (
  'pending',
  'approved',
  'rejected',
  'needs_correction'
);

create type gender_type as enum ('male', 'female', 'other', 'prefer_not_to_say');
