-- Add WhatsApp & direct-call contact fields to commercial ads
-- Run this once in the Supabase SQL editor or via supabase db push

ALTER TABLE app_commercial_ads
  ADD COLUMN IF NOT EXISTS whatsapp_country_code text,
  ADD COLUMN IF NOT EXISTS whatsapp_number       text,
  ADD COLUMN IF NOT EXISTS call_country_code     text,
  ADD COLUMN IF NOT EXISTS call_number           text;

-- Optional: index for future queries filtered by country code
-- CREATE INDEX IF NOT EXISTS idx_commercial_ads_wa_country ON app_commercial_ads (whatsapp_country_code);

COMMENT ON COLUMN app_commercial_ads.whatsapp_country_code IS 'Dial code e.g. +965 (Kuwait)';
COMMENT ON COLUMN app_commercial_ads.whatsapp_number       IS 'Local number digits only e.g. 12345678';
COMMENT ON COLUMN app_commercial_ads.call_country_code     IS 'Dial code e.g. +965 (Kuwait)';
COMMENT ON COLUMN app_commercial_ads.call_number           IS 'Local number digits only e.g. 12345678';
