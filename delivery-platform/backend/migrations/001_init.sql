-- =============================================================================
-- Kwality Indian Cuisine & Ice Cream (Bakersfield, CA)
-- Delivery Partner & Dispatch Platform — PostgreSQL Schema Migration
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enum types for strict domain integrity
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'temp_class') THEN
    CREATE TYPE temp_class AS ENUM ('HOT', 'COLD', 'AMBIENT');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_temp_type') THEN
    CREATE TYPE order_temp_type AS ENUM ('HOT_ONLY', 'COLD_ONLY', 'MIXED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE order_status AS ENUM (
      'CREATED',
      'ASSIGNED',
      'ACCEPTED',
      'REACHED_RESTAURANT',
      'PICKED_UP',
      'REACHED_CUSTOMER',
      'DELIVERED',
      'OFFER_REJECTED',
      'OFFER_EXPIRED',
      'CANCELLED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'rider_status') THEN
    CREATE TYPE rider_status AS ENUM ('OFFLINE', 'ONLINE_IDLE', 'OFFERED', 'BUSY');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'offer_status') THEN
    CREATE TYPE offer_status AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'SUPERSEDED');
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 1. branches — Only TWO Kwality Bakersfield pickup locations exist
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branches (
  id                 TEXT PRIMARY KEY,              -- 'california-ave' | 'panama-ln'
  name               TEXT NOT NULL,
  short_name         TEXT NOT NULL,
  address            TEXT NOT NULL,
  city               TEXT NOT NULL DEFAULT 'Bakersfield',
  state              TEXT NOT NULL DEFAULT 'CA',
  postal_code        TEXT NOT NULL,
  phone              TEXT NOT NULL,                 -- +1 format
  timezone           TEXT NOT NULL DEFAULT 'America/Los_Angeles',
  open_time          TIME NOT NULL,                 -- 11:00:00
  close_time         TIME NOT NULL,                 -- 22:00:00 or 22:30:00
  lat                DOUBLE PRECISION NOT NULL,
  lng                DOUBLE PRECISION NOT NULL,
  geofence_radius_m  INTEGER NOT NULL DEFAULT 100,
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. menu_items — Tagged HOT / COLD / AMBIENT with prep_minutes
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS menu_items (
  id                 TEXT PRIMARY KEY,
  name               TEXT NOT NULL,
  category           TEXT NOT NULL,                 -- North Indian | South Indian | Snacks & Chaats | Ice Creams, Kulfi & Falooda
  price_usd          NUMERIC(10, 2) NOT NULL CHECK (price_usd >= 0),
  temp_class         temp_class NOT NULL,
  prep_minutes       INTEGER NOT NULL CHECK (prep_minutes >= 1),
  is_available       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_menu_items_temp_class ON menu_items(temp_class);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category);

-- -----------------------------------------------------------------------------
-- 3. riders — Pre-created by admin/seed (no public signup/KYC in scope)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS riders (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code      TEXT UNIQUE NOT NULL,
  full_name          TEXT NOT NULL,
  phone              TEXT UNIQUE NOT NULL,          -- E.164 '+1661...'
  home_branch_id     TEXT NOT NULL REFERENCES branches(id),
  active_branch_id   TEXT REFERENCES branches(id),
  vehicle_label      TEXT NOT NULL DEFAULT 'Car',
  has_hot_bag        BOOLEAN NOT NULL DEFAULT TRUE,
  has_cold_bag       BOOLEAN NOT NULL DEFAULT TRUE,
  status             rider_status NOT NULL DEFAULT 'OFFLINE',
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  last_lat           DOUBLE PRECISION,
  last_lng           DOUBLE PRECISION,
  last_location_at   TIMESTAMPTZ,
  recent_offers      INTEGER NOT NULL DEFAULT 0,
  recent_accepts     INTEGER NOT NULL DEFAULT 0,
  accept_rate        DOUBLE PRECISION NOT NULL DEFAULT 0.90 CHECK (accept_rate >= 0 AND accept_rate <= 1),
  active_order_count INTEGER NOT NULL DEFAULT 0,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_riders_status ON riders(status);
CREATE INDEX IF NOT EXISTS idx_riders_active_branch ON riders(active_branch_id);

-- -----------------------------------------------------------------------------
-- 4. customers
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name          TEXT NOT NULL,
  phone              TEXT UNIQUE NOT NULL,          -- E.164 '+1...'
  email              TEXT,
  default_address    TEXT,
  default_lat        DOUBLE PRECISION,
  default_lng        DOUBLE PRECISION,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. orders — Core dispatch entity with cold-chain type & timestamps
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_order_ref          TEXT UNIQUE,          -- e.g. from kwalitybakersfield.com
  order_number                TEXT UNIQUE NOT NULL, -- e.g. 'KW-2401'
  branch_id                   TEXT NOT NULL REFERENCES branches(id),
  customer_id                 UUID NOT NULL REFERENCES customers(id),
  assigned_rider_id           UUID REFERENCES riders(id),
  batch_id                    UUID,                 -- Shared by up to 2 bundled same-branch orders
  status                      order_status NOT NULL DEFAULT 'CREATED',
  order_temp_type             order_temp_type NOT NULL DEFAULT 'HOT_ONLY',

  -- Drop-off location & delivery metadata
  drop_address                TEXT NOT NULL,
  drop_lat                    DOUBLE PRECISION NOT NULL,
  drop_lng                    DOUBLE PRECISION NOT NULL,
  delivery_notes              TEXT,
  delivery_otp                TEXT NOT NULL,        -- 4-digit customer handover OTP
  delivery_photo_url          TEXT,
  geofence_arrival_verified   BOOLEAN NOT NULL DEFAULT FALSE,
  delivery_without_geofence   BOOLEAN NOT NULL DEFAULT FALSE,

  -- Customer financials (KWALITY10 reduces customer_total ONLY, never rider payout)
  subtotal_usd                NUMERIC(10, 2) NOT NULL CHECK (subtotal_usd >= 0),
  promo_code                  TEXT,
  promo_discount_usd          NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (promo_discount_usd >= 0),
  tax_usd                     NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (tax_usd >= 0),
  delivery_fee_usd            NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee_usd >= 0),
  tip_usd                     NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (tip_usd >= 0),
  customer_total_usd          NUMERIC(10, 2) NOT NULL CHECK (customer_total_usd >= 0),

  -- Prediction & cold-chain constraints
  predicted_prep_minutes      DOUBLE PRECISION NOT NULL DEFAULT 15,
  predicted_ready_at          TIMESTAMPTZ NOT NULL,
  predicted_pickup_miles      DOUBLE PRECISION,
  predicted_drop_miles        DOUBLE PRECISION NOT NULL DEFAULT 2.0,
  predicted_branch_to_drop_m  DOUBLE PRECISION NOT NULL DEFAULT 10.0,
  cold_melt_limit_minutes     INTEGER,              -- Non-null for COLD_ONLY / MIXED
  promised_sla_at             TIMESTAMPTZ,

  -- Offer / retry payout bumping
  offer_attempt_count         INTEGER NOT NULL DEFAULT 0,
  payout_bump_usd             NUMERIC(10, 2) NOT NULL DEFAULT 0,
  excluded_rider_ids          UUID[] NOT NULL DEFAULT '{}',
  surge_multiplier            NUMERIC(5, 2) NOT NULL DEFAULT 1.00,

  -- Lifecycle timestamps
  placed_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  assigned_at                 TIMESTAMPTZ,
  accepted_at                 TIMESTAMPTZ,
  reached_restaurant_at       TIMESTAMPTZ,
  picked_up_at                TIMESTAMPTZ,
  reached_customer_at         TIMESTAMPTZ,
  delivered_at                TIMESTAMPTZ,
  cancelled_at                TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_branch_status ON orders(branch_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_rider ON orders(assigned_rider_id);
CREATE INDEX IF NOT EXISTS idx_orders_batch ON orders(batch_id);
CREATE INDEX IF NOT EXISTS idx_orders_placed_at ON orders(placed_at DESC);

-- -----------------------------------------------------------------------------
-- 6. order_items — Snapshot of temp_class and prep_minutes at order time
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id           UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id       TEXT REFERENCES menu_items(id),
  name               TEXT NOT NULL,
  category           TEXT NOT NULL,
  quantity           INTEGER NOT NULL CHECK (quantity >= 1),
  unit_price_usd     NUMERIC(10, 2) NOT NULL CHECK (unit_price_usd >= 0),
  temp_class         temp_class NOT NULL,
  prep_minutes       INTEGER NOT NULL CHECK (prep_minutes >= 1),
  notes              TEXT
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- -----------------------------------------------------------------------------
-- 7. offers — Every dispatch offer attempt with 30s expiration & payout snapshot
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS offers (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                 UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  rider_id                 UUID NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  batch_id                 UUID,
  attempt_number           INTEGER NOT NULL DEFAULT 1,
  status                   offer_status NOT NULL DEFAULT 'PENDING',
  cost_score               DOUBLE PRECISION NOT NULL,
  cost_breakdown_json      JSONB NOT NULL DEFAULT '{}'::jsonb,
  pickup_miles             DOUBLE PRECISION NOT NULL,
  drop_miles               DOUBLE PRECISION NOT NULL,
  estimated_payout_usd     NUMERIC(10, 2) NOT NULL,
  tip_usd                  NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payout_bump_usd          NUMERIC(10, 2) NOT NULL DEFAULT 0,
  expires_at               TIMESTAMPTZ NOT NULL,
  responded_at             TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offers_order ON offers(order_id);
CREATE INDEX IF NOT EXISTS idx_offers_rider_status ON offers(rider_id, status);
CREATE INDEX IF NOT EXISTS idx_offers_expires_at ON offers(expires_at) WHERE status = 'PENDING';

-- -----------------------------------------------------------------------------
-- 8. rider_locations_log — Audit trail & impossible-jump anomaly tracking
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rider_locations_log (
  id                 BIGSERIAL PRIMARY KEY,
  rider_id           UUID NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  lat                DOUBLE PRECISION NOT NULL,
  lng                DOUBLE PRECISION NOT NULL,
  accuracy_m         DOUBLE PRECISION,
  speed_mph          DOUBLE PRECISION,
  accepted           BOOLEAN NOT NULL DEFAULT TRUE,
  rejection_reason   TEXT,
  recorded_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rider_locations_rider_time
  ON rider_locations_log(rider_id, recorded_at DESC);

-- -----------------------------------------------------------------------------
-- 9. earnings — One immutable row per delivered order (100% tip to rider)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS earnings (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id                 UUID NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  order_id                 UUID UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  branch_id                TEXT NOT NULL REFERENCES branches(id),
  distance_miles           DOUBLE PRECISION NOT NULL DEFAULT 0,
  wait_minutes             DOUBLE PRECISION NOT NULL DEFAULT 0,
  base_fee_usd             NUMERIC(10, 2) NOT NULL,
  distance_fee_usd         NUMERIC(10, 2) NOT NULL,
  waiting_fee_usd          NUMERIC(10, 2) NOT NULL DEFAULT 0,
  surge_bonus_usd          NUMERIC(10, 2) NOT NULL DEFAULT 0,
  incentive_bonus_usd      NUMERIC(10, 2) NOT NULL DEFAULT 0,
  retry_bump_usd           NUMERIC(10, 2) NOT NULL DEFAULT 0,
  tip_usd                  NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_payout_usd         NUMERIC(10, 2) NOT NULL,
  surge_multiplier         NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
  settled_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_earnings_rider_settled ON earnings(rider_id, settled_at DESC);

-- -----------------------------------------------------------------------------
-- 10. incentives — Time/branch/volume bonuses configured for Bakersfield
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS incentives (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title              TEXT NOT NULL,
  description        TEXT NOT NULL,
  branch_id          TEXT REFERENCES branches(id), -- NULL = applies to both branches
  bonus_type         TEXT NOT NULL CHECK (bonus_type IN ('PER_ORDER_FLAT', 'MULTIPLIER', 'TARGET_BONUS')),
  amount_usd         NUMERIC(10, 2) NOT NULL DEFAULT 0,
  multiplier         NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
  min_orders_target  INTEGER,
  starts_at          TIMESTAMPTZ NOT NULL,
  ends_at            TIMESTAMPTZ NOT NULL,
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incentives_active ON incentives(is_active, starts_at, ends_at);

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_branches_updated_at ON branches;
CREATE TRIGGER trg_branches_updated_at BEFORE UPDATE ON branches FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS trg_menu_items_updated_at ON menu_items;
CREATE TRIGGER trg_menu_items_updated_at BEFORE UPDATE ON menu_items FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS trg_riders_updated_at ON riders;
CREATE TRIGGER trg_riders_updated_at BEFORE UPDATE ON riders FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS trg_customers_updated_at ON customers;
CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
