-- Add 'steward' to public.profile_role enum (must run in its own transaction before being referenced).
ALTER TYPE public.profile_role ADD VALUE IF NOT EXISTS 'steward';
