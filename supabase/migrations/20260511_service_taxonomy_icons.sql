-- Add icon support to service taxonomy levels 2 and 3
-- Mirrors the existing pattern on app_service_categories.icon (text: URL or slug key)
-- Level 1 (app_service_categories) already has icon column — no change needed.

-- Level 2: parent categories (discipline)
alter table public.app_service_subcategories
  add column if not exists icon text default null;

comment on column public.app_service_subcategories.icon is
  'Icon for this service discipline. Either a public HTTPS URL (loaded by ExpoImage) '
  'or a MaterialCommunityIcons slug key (e.g. "cleaning", "plumbing"). '
  'Null = use client-side slug fallback map.';

-- Level 3: child categories (actionable service)
alter table public.app_service_child_categories
  add column if not exists icon text default null;

comment on column public.app_service_child_categories.icon is
  'Icon for this actionable service type. Either a public HTTPS URL or a '
  'MaterialCommunityIcons slug key. Null = use client-side slug fallback map.';

-- Indexes are not needed for a text column that is only read, not filtered on.
-- No RLS changes — existing policies on these tables remain unchanged.

-- ─────────────────────────────────────────────────────────────────
-- OPTIONAL: seed some well-known slugs so the app shows richer icons
-- immediately without needing an image upload.  These are slug values
-- the app's SUBCATEGORY_ICON_MAP / CHILD_ICON_MAP already understands.
-- Run only if the rows already exist in your environment; safe to skip.
-- ─────────────────────────────────────────────────────────────────
-- UPDATE public.app_service_subcategories SET icon = 'cleaning'  WHERE slug = 'cleaning';
-- UPDATE public.app_service_subcategories SET icon = 'plumbing'  WHERE slug = 'plumbing';
-- (Add more as needed — icons are looked up client-side by slug key)
