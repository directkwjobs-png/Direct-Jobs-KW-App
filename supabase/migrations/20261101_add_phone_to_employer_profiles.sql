-- Migration: Add phone column to employer_profiles
-- Used to store employer/company representative contact phone number with country dial code

ALTER TABLE public.employer_profiles
  ADD COLUMN IF NOT EXISTS phone text;

COMMENT ON COLUMN public.employer_profiles.phone IS 'Mandatory employer contact phone number with country dial code';
