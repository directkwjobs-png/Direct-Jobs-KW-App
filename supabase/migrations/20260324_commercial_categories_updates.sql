-- Commercial categories updates:
-- 1) Cars -> Rental Cars
-- 2) Add Nursing
-- 3) Add CCTV Cameras
-- 4) Add Cleaning Services
-- 5) Add Painting

-- 1) Rename existing automotive category labels
UPDATE public.app_commercial_categories
SET
  name_en = 'Rental Cars',
  name_ar = 'تأجير سيارات',
  updated_at = now()
WHERE slug = 'automotive';

-- 2-5) Insert new categories (idempotent)
INSERT INTO public.app_commercial_categories (slug, name_ar, name_en, icon, sort_order, is_active)
VALUES
  ('nursing',           'تمريض',          'Nursing',           '🩺', 16, true),
  ('cctv_cameras',      'كاميرات مراقبة', 'CCTV Cameras',      '📷', 17, true),
  ('cleaning_services', 'خدمات التنظيف',  'Cleaning Services', '🧼', 18, true),
  ('painting',          'اصباغ',          'Painting',          '🎨', 19, true)
ON CONFLICT (slug) DO UPDATE
SET
  name_ar = EXCLUDED.name_ar,
  name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon,
  is_active = true,
  updated_at = now();
