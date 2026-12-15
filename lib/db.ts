import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { displayName } from "./validate";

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

/** Creates the table on first use so a fresh Neon database works with zero manual steps. */
export function ensureSchema() {
  if (!schemaReady) {
    const q = sql();
    schemaReady = (async () => {
      await q`CREATE TABLE IF NOT EXISTS plays (
        id                uuid PRIMARY KEY,
        name              text NOT NULL,
        phone             text NOT NULL,
        email             text,
        marketing_consent boolean NOT NULL DEFAULT false,
        score             integer,
        gems              integer,
        best_combo        integer,
        duration_sec      integer,
        created_at        timestamptz NOT NULL DEFAULT now(),
        completed_at      timestamptz
      )`;
      await q`CREATE INDEX IF NOT EXISTS plays_phone_idx ON plays (phone)`;
      await q`CREATE INDEX IF NOT EXISTS plays_score_idx ON plays (score DESC) WHERE score IS NOT NULL`;
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

export type LeaderRow = { name: string; score: number };

export async function topScores(limit = 10): Promise<LeaderRow[]> {
  await ensureSchema();
  const rows = await sql()`
    SELECT name, score FROM (
      SELECT DISTINCT ON (phone) name, score, created_at
      FROM plays WHERE score IS NOT NULL
      ORDER BY phone, score DESC, created_at ASC
    ) best
    ORDER BY score DESC, created_at ASC
    LIMIT ${limit}`;
  // Only first name + initial ever leaves the server.
  return (rows as LeaderRow[]).map((r) => ({ name: displayName(r.name), score: r.score }));
}
