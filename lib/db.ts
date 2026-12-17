import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { displayName, validateName } from "./validate";
import type { GameMode } from "./modes";

let _sql: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<void> | null = null;

export function sql() {
  if (!_sql) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    _sql = neon(url);
  }
  return _sql;
}

/**
 * Three tables, created automatically on first use:
 *   players        – one row per person (unique mobile number)
 *   game_sessions  – one row per game played, linked to a player
 *   coupons        – discount codes earned by reaching a milestone, linked to the session
 */
export function ensureSchema() {
  if (!schemaReady) {
    const q = sql();
    schemaReady = (async () => {
      await q`CREATE TABLE IF NOT EXISTS players (
        id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        phone             text NOT NULL UNIQUE,
        name              text NOT NULL,
        email             text,
        marketing_consent boolean NOT NULL DEFAULT false,
        created_at        timestamptz NOT NULL DEFAULT now(),
        updated_at        timestamptz NOT NULL DEFAULT now()
      )`;
      await q`CREATE TABLE IF NOT EXISTS game_sessions (
        id            uuid PRIMARY KEY,
        player_id     uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        mode          text NOT NULL CHECK (mode IN ('catch', 'toss', 'match')),
        score         integer,
        treasures     integer,
        best_combo    integer,
        duration_sec  integer,
        discount_pct  integer NOT NULL DEFAULT 0,
        started_at    timestamptz NOT NULL DEFAULT now(),
        completed_at  timestamptz
      )`;
      // Additive upgrades (safe to re-run): server-side open time for anti-cheat timing, and a reason
      // when a result was held back from coupons/leaderboards.
      await q`ALTER TABLE game_sessions ADD COLUMN IF NOT EXISTS opened_at timestamptz NOT NULL DEFAULT now()`;
      await q`ALTER TABLE game_sessions ADD COLUMN IF NOT EXISTS flagged text`;
      await q`CREATE INDEX IF NOT EXISTS game_sessions_player_idx ON game_sessions (player_id)`;
      await q`CREATE INDEX IF NOT EXISTS game_sessions_board_idx ON game_sessions (mode, score DESC) WHERE score IS NOT NULL`;
      await q`CREATE TABLE IF NOT EXISTS coupons (
        id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code          text NOT NULL UNIQUE,
        player_id     uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        session_id    uuid NOT NULL UNIQUE REFERENCES game_sessions(id) ON DELETE CASCADE,
        discount_pct  integer NOT NULL CHECK (discount_pct > 0),
        created_at    timestamptz NOT NULL DEFAULT now(),
        redeemed_at   timestamptz
      )`;
      await q`CREATE INDEX IF NOT EXISTS coupons_player_idx ON coupons (player_id)`;
      // Shopify link: the store's discount id for this code, the code it was created with, the last
      // sync error, and the online order that used it.
      await q`ALTER TABLE coupons ADD COLUMN IF NOT EXISTS shopify_id text`;
      await q`ALTER TABLE coupons ADD COLUMN IF NOT EXISTS shopify_code text`;
      await q`ALTER TABLE coupons ADD COLUMN IF NOT EXISTS shopify_error text`;
      await q`ALTER TABLE coupons ADD COLUMN IF NOT EXISTS redeemed_order text`;
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

export type LeaderRow = { name: string; score: number; discount: number };

/** Best score per player for one game mode, with the discount that score unlocked. */
export async function topScores(mode: GameMode, limit = 10): Promise<LeaderRow[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT p.name, b.score, b.discount_pct
    FROM (
      SELECT DISTINCT ON (player_id) player_id, score, discount_pct, completed_at
      FROM game_sessions
      WHERE mode = ${mode} AND score IS NOT NULL AND score > 0 AND flagged IS NULL
      ORDER BY player_id, score DESC, completed_at ASC
    ) b
    JOIN players p ON p.id = b.player_id
    ORDER BY b.score DESC, b.completed_at ASC
    LIMIT ${limit * 3}`) as { name: string; score: number; discount_pct: number }[];
  // Entries made before the stricter name rules ("Asdfb") stay in the data but never reach the public board.
  // Only first name + initial ever leaves the server.
  return rows
    .filter((r) => !validateName(r.name))
    .slice(0, limit)
    .map((r) => ({ name: displayName(r.name), score: r.score, discount: r.discount_pct }));
}
