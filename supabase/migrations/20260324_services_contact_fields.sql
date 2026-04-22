-- Replace free-text phone/whatsapp with structured dial-code + local-number fields
-- (mirrors the commercial ads contact pattern on app_commercial_ads)

-- 1. Add new columns
ALTER TABLE app_services
  ADD COLUMN IF NOT EXISTS whatsapp_country_code text,
  ADD COLUMN IF NOT EXISTS whatsapp_number       text,
  ADD COLUMN IF NOT EXISTS call_country_code     text,
  ADD COLUMN IF NOT EXISTS call_number           text;

-- 2. Migrate existing data (default to Kuwait +965)
UPDATE app_services
SET
  call_country_code     = '+965',
  call_number           = regexp_replace(phone, '[^0-9]', '', 'g'),
  whatsapp_country_code = CASE WHEN whatsapp IS NOT NULL AND whatsapp <> '' THEN '+965' ELSE NULL END,
  whatsapp_number       = CASE WHEN whatsapp IS NOT NULL AND whatsapp <> '' THEN regexp_replace(whatsapp, '[^0-9]', '', 'g') ELSE NULL END
WHERE call_number IS NULL;

-- 3. Drop old columns
ALTER TABLE app_services
  DROP COLUMN IF EXISTS phone,
  DROP COLUMN IF EXISTS whatsapp;

COMMENT ON COLUMN app_services.whatsapp_country_code IS 'Dial code e.g. +965 (Kuwait)';
COMMENT ON COLUMN app_services.whatsapp_number       IS 'Local number digits only e.g. 12345678';
COMMENT ON COLUMN app_services.call_country_code     IS 'Dial code e.g. +965 (Kuwait)';
COMMENT ON COLUMN app_services.call_number           IS 'Local number digits only e.g. 12345678';
