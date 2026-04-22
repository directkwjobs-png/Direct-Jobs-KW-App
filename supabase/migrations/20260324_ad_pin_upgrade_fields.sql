-- Add paid pin-upgrade lifecycle fields across all ad tables.
-- Pin upgrade pricing/lifecycle:
--   - 10 KWD per upgrade
--   - 7 days pin duration

ALTER TABLE app_applications
  ADD COLUMN IF NOT EXISTS pin_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS pin_payment_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS pin_payment_id uuid NULL,
  ADD COLUMN IF NOT EXISTS pin_amount numeric(10,2) NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS pin_expires_at timestamptz NULL;

ALTER TABLE app_commercial_ads
  ADD COLUMN IF NOT EXISTS pin_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS pin_payment_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS pin_payment_id uuid NULL,
  ADD COLUMN IF NOT EXISTS pin_amount numeric(10,2) NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS pin_expires_at timestamptz NULL;

ALTER TABLE app_services
  ADD COLUMN IF NOT EXISTS pin_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS pin_payment_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS pin_payment_id uuid NULL,
  ADD COLUMN IF NOT EXISTS pin_amount numeric(10,2) NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS pin_expires_at timestamptz NULL;

-- Add lightweight constraints to keep states valid.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_app_applications_pin_status'
  ) THEN
    ALTER TABLE app_applications
      ADD CONSTRAINT chk_app_applications_pin_status
      CHECK (pin_status IN ('none', 'active', 'expired'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_app_commercial_ads_pin_status'
  ) THEN
    ALTER TABLE app_commercial_ads
      ADD CONSTRAINT chk_app_commercial_ads_pin_status
      CHECK (pin_status IN ('none', 'active', 'expired'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_app_services_pin_status'
  ) THEN
    ALTER TABLE app_services
      ADD CONSTRAINT chk_app_services_pin_status
      CHECK (pin_status IN ('none', 'active', 'expired'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_app_applications_pin_payment_status'
  ) THEN
    ALTER TABLE app_applications
      ADD CONSTRAINT chk_app_applications_pin_payment_status
      CHECK (pin_payment_status IN ('none', 'pending', 'paid', 'failed', 'cancelled'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_app_commercial_ads_pin_payment_status'
  ) THEN
    ALTER TABLE app_commercial_ads
      ADD CONSTRAINT chk_app_commercial_ads_pin_payment_status
      CHECK (pin_payment_status IN ('none', 'pending', 'paid', 'failed', 'cancelled'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_app_services_pin_payment_status'
  ) THEN
    ALTER TABLE app_services
      ADD CONSTRAINT chk_app_services_pin_payment_status
      CHECK (pin_payment_status IN ('none', 'pending', 'paid', 'failed', 'cancelled'));
  END IF;
END $$;

-- Listing performance for active pins.
CREATE INDEX IF NOT EXISTS idx_app_applications_pin_active
  ON app_applications (pinned_at DESC, created_at DESC)
  WHERE pin_status = 'active';

CREATE INDEX IF NOT EXISTS idx_app_commercial_ads_pin_active
  ON app_commercial_ads (pinned_at DESC, created_at DESC)
  WHERE pin_status = 'active';

CREATE INDEX IF NOT EXISTS idx_app_services_pin_active
  ON app_services (pinned_at DESC, created_at DESC)
  WHERE pin_status = 'active';

COMMENT ON COLUMN app_applications.pin_status IS 'none|active|expired';
COMMENT ON COLUMN app_applications.pin_payment_status IS 'none|pending|paid|failed|cancelled';
COMMENT ON COLUMN app_applications.pin_amount IS 'Pin upgrade amount in KWD, default 10';
COMMENT ON COLUMN app_applications.pinned_at IS 'Pin activation timestamp';
COMMENT ON COLUMN app_applications.pin_expires_at IS 'Pin expiry timestamp';

COMMENT ON COLUMN app_commercial_ads.pin_status IS 'none|active|expired';
COMMENT ON COLUMN app_commercial_ads.pin_payment_status IS 'none|pending|paid|failed|cancelled';
COMMENT ON COLUMN app_commercial_ads.pin_amount IS 'Pin upgrade amount in KWD, default 10';
COMMENT ON COLUMN app_commercial_ads.pinned_at IS 'Pin activation timestamp';
COMMENT ON COLUMN app_commercial_ads.pin_expires_at IS 'Pin expiry timestamp';

COMMENT ON COLUMN app_services.pin_status IS 'none|active|expired';
COMMENT ON COLUMN app_services.pin_payment_status IS 'none|pending|paid|failed|cancelled';
COMMENT ON COLUMN app_services.pin_amount IS 'Pin upgrade amount in KWD, default 10';
COMMENT ON COLUMN app_services.pinned_at IS 'Pin activation timestamp';
COMMENT ON COLUMN app_services.pin_expires_at IS 'Pin expiry timestamp';
