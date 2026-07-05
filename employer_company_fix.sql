-- ============================================================
-- EMPLOYER COMPANY FIX MIGRATION
-- Run this in: Supabase Dashboard → SQL Editor
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Add RLS policy so members can read their OWN memberships
-- ────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "members_select_own" ON public.app_company_members;
CREATE POLICY "members_select_own"
  ON public.app_company_members
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- ────────────────────────────────────────────────────────────
-- 2. Add RLS policy so companies can be read by owner_user_id
--    (fallback: owner can query app_companies directly by their user_id)
-- ────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "companies_select_owner" ON public.app_companies;
CREATE POLICY "companies_select_owner"
  ON public.app_companies
  FOR SELECT
  TO authenticated
  USING (owner_user_id = auth.uid());

-- ────────────────────────────────────────────────────────────
-- 3. Function: auto-create company + member row for new employers
--    Called from a trigger on auth.users when a new user signs up
--    with role = 'employer'
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_auto_create_employer_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_name text;
  v_full_name    text;
  v_company_id   uuid;
BEGIN
  -- Only run for employer accounts
  IF (NEW.raw_user_meta_data->>'role') NOT IN ('employer', 'company') THEN
    RETURN NEW;
  END IF;

  v_company_name := COALESCE(
    NEW.raw_user_meta_data->>'company_name',
    NEW.raw_user_meta_data->>'full_name',
    'Company'
  );
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');

  -- Only create if there's no existing company owned by this user
  SELECT id INTO v_company_id
    FROM public.app_companies
   WHERE owner_user_id = NEW.id
   LIMIT 1;

  IF v_company_id IS NULL THEN
    -- Insert company
    INSERT INTO public.app_companies (
      owner_user_id,
      name,
      display_name,
      is_verified,
      created_at,
      updated_at
    )
    VALUES (
      NEW.id,
      v_company_name,
      v_company_name,
      false,
      now(),
      now()
    )
    RETURNING id INTO v_company_id;

    -- Insert member row (owner role)
    INSERT INTO public.app_company_members (
      company_id,
      user_id,
      role,
      created_at
    )
    VALUES (
      v_company_id,
      NEW.id,
      'owner'::company_member_role,
      now()
    )
    ON CONFLICT DO NOTHING;
  ELSE
    -- Company exists, ensure they're a member
    INSERT INTO public.app_company_members (
      company_id,
      user_id,
      role,
      created_at
    )
    VALUES (
      v_company_id,
      NEW.id,
      'owner'::company_member_role,
      now()
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- ────────────────────────────────────────────────────────────
-- 4. Attach trigger to auth.users
-- ────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_auto_create_employer_company ON auth.users;
CREATE TRIGGER trg_auto_create_employer_company
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_auto_create_employer_company();

-- ────────────────────────────────────────────────────────────
-- 5. BACKFILL: Fix all EXISTING employer accounts that have no company
--    This handles users who already registered before this fix
-- ────────────────────────────────────────────────────────────
DO $$
DECLARE
  rec RECORD;
  v_company_id uuid;
  v_company_name text;
BEGIN
  -- Loop over all employer auth users with no company
  FOR rec IN
    SELECT
      u.id,
      u.raw_user_meta_data->>'company_name' AS company_name,
      u.raw_user_meta_data->>'full_name'    AS full_name,
      u.email
    FROM auth.users u
    WHERE (u.raw_user_meta_data->>'role' IN ('employer', 'company'))
      AND NOT EXISTS (
        SELECT 1 FROM public.app_company_members cm WHERE cm.user_id = u.id
      )
  LOOP
    v_company_name := COALESCE(rec.company_name, rec.full_name, rec.email, 'Company');

    -- Check if they own a company already (but have no member row)
    SELECT id INTO v_company_id
      FROM public.app_companies
     WHERE owner_user_id = rec.id
     LIMIT 1;

    IF v_company_id IS NULL THEN
      -- Create company
      INSERT INTO public.app_companies (
        owner_user_id, name, display_name, is_verified, created_at, updated_at
      )
      VALUES (rec.id, v_company_name, v_company_name, false, now(), now())
      RETURNING id INTO v_company_id;
    END IF;

    -- Create member row
    INSERT INTO public.app_company_members (company_id, user_id, role, created_at)
    VALUES (v_company_id, rec.id, 'owner'::company_member_role, now())
    ON CONFLICT DO NOTHING;

    RAISE NOTICE 'Backfilled company for user: %', rec.id;
  END LOOP;
END;
$$;

-- ────────────────────────────────────────────────────────────
-- 6. Verify the fix
-- ────────────────────────────────────────────────────────────
-- Run this SELECT after to confirm all employer users now have a company:
-- SELECT u.id, u.email, c.id AS company_id, c.name AS company_name, cm.role
-- FROM auth.users u
-- LEFT JOIN app_company_members cm ON cm.user_id = u.id
-- LEFT JOIN app_companies c ON c.id = cm.company_id
-- WHERE u.raw_user_meta_data->>'role' IN ('employer', 'company')
-- ORDER BY u.created_at DESC;
