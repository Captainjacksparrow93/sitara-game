-- Sitara by Vini · Game booth – Neon schema.
-- The API creates all of this automatically on first request; run it manually only if you prefer.

-- One row per person, identified by mobile number.
CREATE TABLE IF NOT EXISTS players (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone             text NOT NULL UNIQUE,          -- e.g. +919876543210
  name              text NOT NULL,
  email             text,                          -- optional
  marketing_consent boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- One row per game played.
CREATE TABLE IF NOT EXISTS game_sessions (
  id            uuid PRIMARY KEY,                  -- generated on the kiosk, so offline plays sync without duplicates
  player_id     uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  mode          text NOT NULL CHECK (mode IN ('catch', 'toss', 'match')),
  score         integer,                           -- NULL until the round finishes
  treasures     integer,
  best_combo    integer,
  duration_sec  integer,
  discount_pct  integer NOT NULL DEFAULT 0,        -- 0, 10 or 20
  started_at    timestamptz NOT NULL DEFAULT now(),
  completed_at  timestamptz
);
CREATE INDEX IF NOT EXISTS game_sessions_player_idx ON game_sessions (player_id);
CREATE INDEX IF NOT EXISTS game_sessions_board_idx  ON game_sessions (mode, score DESC) WHERE score IS NOT NULL;

-- Discount coupons earned at 10,000 (10%) and 20,000 (20%) points.
CREATE TABLE IF NOT EXISTS coupons (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code          text NOT NULL UNIQUE,              -- e.g. SITARA20-1A2B3C4D
  player_id     uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  session_id    uuid NOT NULL UNIQUE REFERENCES game_sessions(id) ON DELETE CASCADE,
  discount_pct  integer NOT NULL CHECK (discount_pct > 0),
  created_at    timestamptz NOT NULL DEFAULT now(),
  redeemed_at   timestamptz                        -- set from the /admin page when used
);
CREATE INDEX IF NOT EXISTS coupons_player_idx ON coupons (player_id);
