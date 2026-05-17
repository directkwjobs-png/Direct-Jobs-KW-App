-- Update all banners to use the new Black Friday promo image.
-- NOTE: The URL below contains the Supabase project ref hardcoded.
-- This migration has already been applied; do NOT modify the SQL.
-- Future migrations that reference storage URLs should use a
-- project-agnostic base or derive the URL from current_setting/env.
UPDATE public.banners
SET image_url = 'https://lnwwrzydfpybsecrgiay.supabase.co/storage/v1/object/public/banners/black-friday-sale-promo-banner-with-abstract-balloon-red-and-black-ratio-2-1-landscape-template-eps10-vector.jpg';
