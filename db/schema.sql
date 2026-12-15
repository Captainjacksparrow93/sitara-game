-- Sitara Gem Rush – Neon schema.
-- The API also creates this automatically on first request; run it manually only if you prefer.
-- One row per game played. A "lead" is a distinct phone number.

CREATE TABLE IF NOT EXISTS plays (
  id                uuid PRIMARY KEY,          -- generated on the kiosk (lets offline plays sync idempotently)
  name              text NOT NULL,
  phone             text NOT NULL,             -- E.164-style, e.g. +919876543210
  email             text,                      -- optional
  marketing_consent boolean NOT NULL DEFAULT false,
  score             integer,                   -- NULL until the round finishes
  gems              integer,
  best_combo        integer,
  duration_sec      integer,
  created_at        timestamptz NOT NULL DEFAULT now(),
  completed_at      timestamptz
);

CREATE INDEX IF NOT EXISTS plays_phone_idx ON plays (phone);
CREATE INDEX IF NOT EXISTS plays_score_idx ON plays (score DESC) WHERE score IS NOT NULL;

-- Handy view: one row per lead with their latest details and best score.
CREATE OR REPLACE VIEW leads AS
SELECT DISTINCT ON (phone)
  phone,
  name,
  email,
  marketing_consent,
  (SELECT count(*) FROM plays p2 WHERE p2.phone = p.phone)          AS plays,
  (SELECT max(score) FROM plays p3 WHERE p3.phone = p.phone)        AS best_score,
  (SELECT min(created_at) FROM plays p4 WHERE p4.phone = p.phone)   AS first_seen
FROM plays p
ORDER BY phone, created_at DESC;
