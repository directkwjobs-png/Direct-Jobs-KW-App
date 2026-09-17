-- ============================================================
-- MIGRATION: Multi-Country Market Engine
-- Version  : 20260901
-- Author   : Antigravity AI / Direct Jobs
-- Purpose  : Enable separate country market segmentation.
--
-- IMPORTANT NOTES:
--   - `app_countries` already EXISTS in the DB and is used for
--     NATIONALITIES of users (job seekers' country of origin).
--     We do NOT touch or modify that table.
--   - `whatsapp_country_code` / `call_country_code` on ads/services
--     are phone dial-code helpers, also left untouched.
--   - This migration creates a SEPARATE `app_markets` table to
--     represent the commercial country markets (KW, SA, AE) and
--     uses `market_code` as the discriminator on all business
--     entity tables — a completely different namespace.
-- ============================================================


-- ── STEP 1: Create app_markets (Commercial Market Settings) ──────────────────
-- Distinct from app_countries (nationality lookup).
-- Stores per-market pricing metadata and exchange rates.

CREATE TABLE IF NOT EXISTS public.app_markets (
  market_code       text PRIMARY KEY,              -- e.g. 'KW', 'SA', 'AE'
  name_en           text NOT NULL,
  name_ar           text NOT NULL,
  currency_code     text NOT NULL,                 -- e.g. 'KWD', 'SAR', 'AED'
  currency_symbol   text NOT NULL,                 -- e.g. 'د.ك', 'ر.س', 'د.إ'
  exchange_rate     numeric(10, 4) NOT NULL DEFAULT 1.0,  -- multiplier vs KWD base
  flag_emoji        text,
  is_active         boolean NOT NULL DEFAULT true,
  sort_order        integer NOT NULL DEFAULT 999,
  created_at        timestamptz NOT NULL DEFAULT timezone('utc', now())
);

COMMENT ON TABLE public.app_markets IS
  'Active commercial country markets. Distinct from app_countries which stores nationalities.';
COMMENT ON COLUMN public.app_markets.exchange_rate IS
  'Rate relative to KWD (Kuwait Dinar = 1.0). Pricing formula: localized_price = base_price × exchange_rate';
COMMENT ON COLUMN public.app_markets.market_code IS
  'ISO 3166-1 alpha-2 code used as the discriminator on all business entity tables (market_code column).';


-- ── STEP 2: Seed launch markets ──────────────────────────────────────────────
INSERT INTO public.app_markets
  (market_code, name_en, name_ar, currency_code, currency_symbol, exchange_rate, flag_emoji, is_active, sort_order)
VALUES
  ('KW', 'Kuwait',       'الكويت',   'KWD', 'د.ك',  1.0000, '🇰🇼', true, 1),
  ('SA', 'Saudi Arabia', 'السعودية', 'SAR', 'ر.س', 12.2350, '🇸🇦', true, 2),
  ('AE', 'UAE',          'الإمارات', 'AED', 'د.إ', 11.9780, '🇦🇪', true, 3)
ON CONFLICT (market_code) DO UPDATE
  SET
    exchange_rate  = EXCLUDED.exchange_rate,
    currency_code  = EXCLUDED.currency_code,
    currency_symbol= EXCLUDED.currency_symbol,
    is_active      = EXCLUDED.is_active,
    sort_order     = EXCLUDED.sort_order;


-- ── STEP 3: RLS for app_markets ───────────────────────────────────────────────
ALTER TABLE public.app_markets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Markets are publicly readable" ON public.app_markets;
CREATE POLICY "Markets are publicly readable"
  ON public.app_markets
  FOR SELECT
  USING (true);


-- ── STEP 4: Add base_price & plan_key to app_plans ───────────────────────────
-- base_price stores the KWD root price.
-- Localized price = base_price × app_markets.exchange_rate
-- plan_key is a stable text identifier (e.g. 'direct_ad_publish').

ALTER TABLE public.app_plans
  ADD COLUMN IF NOT EXISTS plan_key   text UNIQUE,
  ADD COLUMN IF NOT EXISTS base_price numeric(10, 3) NOT NULL DEFAULT 0.000;

-- Backfill base_price from existing price column (which is already in KWD)
UPDATE public.app_plans
SET base_price = COALESCE(price, 0)
WHERE base_price = 0.000;


-- ── STEP 5: Add market_code discriminator to business entity tables ───────────
-- market_code references app_markets.market_code (NOT app_countries.code).
-- DEFAULT 'KW' ensures every existing row is automatically assigned to Kuwait
-- so no existing data becomes invisible after the migration.

DO $$
DECLARE
  t   text;
  tbl text[] := ARRAY[
    'app_applications',
    'app_jobs',
    'app_services',
    'app_commercial_ads',
    'app_companies',
    'banners'
  ];
BEGIN
  FOREACH t IN ARRAY tbl LOOP

    -- Add market_code column (safe: IF NOT EXISTS)
    EXECUTE format(
      'ALTER TABLE public.%I
       ADD COLUMN IF NOT EXISTS market_code text
         NOT NULL
         DEFAULT ''KW''
         REFERENCES public.app_markets(market_code)',
      t
    );

    -- Add an index for fast per-market queries
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS idx_%s_market_code ON public.%I (market_code)',
      t, t
    );

  END LOOP;
END $$;


-- ── STEP 6: Backfill existing rows explicitly to 'KW' ────────────────────────
-- The DEFAULT above handles future inserts; this makes historical rows explicit.

UPDATE public.app_applications  SET market_code = 'KW' WHERE market_code IS NULL OR market_code = 'KW';
UPDATE public.app_jobs          SET market_code = 'KW' WHERE market_code IS NULL OR market_code = 'KW';
UPDATE public.app_services      SET market_code = 'KW' WHERE market_code IS NULL OR market_code = 'KW';
UPDATE public.app_commercial_ads SET market_code = 'KW' WHERE market_code IS NULL OR market_code = 'KW';
UPDATE public.app_companies     SET market_code = 'KW' WHERE market_code IS NULL OR market_code = 'KW';
UPDATE public.banners           SET market_code = 'KW' WHERE market_code IS NULL OR market_code = 'KW';
