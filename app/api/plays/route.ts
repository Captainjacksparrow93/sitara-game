import { NextResponse } from "next/server";
import { ensureSchema, sql, topScores } from "@/lib/db";
import { couponCode, discountFor } from "@/lib/config";
import { parsePlay } from "@/lib/validate";

export const dynamic = "force-dynamic";

/**
 * Idempotent save of a lead and/or one game session.
 *   - registration: no mode, no score  -> upsert the player only
 *   - game chosen:  mode, no score     -> open a game session
 *   - game over:    mode + score       -> complete the session, issue a coupon if a milestone was reached
 * The kiosk may resend the same session (offline queue), so every write is an upsert.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = parsePlay(body);
  if (!parsed.ok) return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
  const p = parsed.value;
  const finished = p.score !== null;
  // The discount is always decided on the server from the score, never trusted from the client.
  const pct = finished ? discountFor(p.score!) : 0;

  try {
    await ensureSchema();
    const q = sql();

    const [player] = await q`
      INSERT INTO players (phone, name, email, marketing_consent)
      VALUES (${p.phoneE164}, ${p.name}, ${p.email}, ${p.consent})
      ON CONFLICT (phone) DO UPDATE SET
        name              = EXCLUDED.name,
        email             = COALESCE(EXCLUDED.email, players.email),
        marketing_consent = players.marketing_consent OR EXCLUDED.marketing_consent,
        updated_at        = now()
      RETURNING id`;

    if (!p.mode) return NextResponse.json({ ok: true });

    await q`
      INSERT INTO game_sessions (id, player_id, mode, score, treasures, best_combo, duration_sec, discount_pct, started_at, completed_at)
      VALUES (${p.id}, ${player.id}, ${p.mode}, ${p.score}, ${p.gems}, ${p.bestCombo}, ${p.durationSec}, ${pct},
              ${p.startedAt}, ${finished ? new Date().toISOString() : null})
      ON CONFLICT (id) DO UPDATE SET
        score        = COALESCE(game_sessions.score, EXCLUDED.score),
        treasures    = COALESCE(game_sessions.treasures, EXCLUDED.treasures),
        best_combo   = COALESCE(game_sessions.best_combo, EXCLUDED.best_combo),
        duration_sec = COALESCE(game_sessions.duration_sec, EXCLUDED.duration_sec),
        discount_pct = GREATEST(game_sessions.discount_pct, EXCLUDED.discount_pct),
        completed_at = COALESCE(game_sessions.completed_at, EXCLUDED.completed_at)`;

    if (!finished) return NextResponse.json({ ok: true });

    let coupon: { code: string; pct: number } | null = null;
    if (pct > 0) {
      const code = couponCode(p.id, pct);
      await q`
        INSERT INTO coupons (code, player_id, session_id, discount_pct)
        VALUES (${code}, ${player.id}, ${p.id}, ${pct})
        ON CONFLICT (session_id) DO NOTHING`;
      const [c] = await q`SELECT code, discount_pct FROM coupons WHERE session_id = ${p.id}`;
      if (c) coupon = { code: c.code, pct: c.discount_pct };
    }

    const [rank] = await q`
      SELECT
        (SELECT count(*)::int FROM (
           SELECT max(score) AS s FROM game_sessions
           WHERE mode = ${p.mode} AND score IS NOT NULL AND player_id <> ${player.id}
           GROUP BY player_id) o
         WHERE o.s > ${p.score}) + 1 AS rank,
        (SELECT count(DISTINCT player_id)::int FROM game_sessions WHERE mode = ${p.mode} AND score IS NOT NULL) AS total`;
    const leaderboard = await topScores(p.mode, 10);
    return NextResponse.json({ ok: true, rank: rank.rank, total: rank.total, leaderboard, coupon });
  } catch (e) {
    console.error("plays POST failed", e);
    return NextResponse.json({ ok: false, error: "Database unavailable" }, { status: 503 });
  }
}
