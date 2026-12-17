import { NextResponse, after } from "next/server";
import { ensureSchema, sql, topScores } from "@/lib/db";
import { MAX_PLAUSIBLE_SCORE, couponCode, discountFor, durationFor } from "@/lib/config";
import { parsePlay } from "@/lib/validate";
import { PHONE_UA } from "@/lib/device";
import { syncCouponQuietly } from "@/lib/shopify";

export const dynamic = "force-dynamic";

/**
 * Idempotent save of a lead and/or one game session.
 *   - registration: no mode, no score  -> upsert the player only
 *   - game chosen:  mode, no score     -> open a game session
 *   - game over:    mode + score       -> complete the session, issue a coupon if a milestone was reached
 * The kiosk may resend the same session (offline queue), so every write is an upsert.
 */
// Phones are not allowed to play: the game is for the booth's touch panel only.


export async function POST(req: Request) {
  if (PHONE_UA.test(req.headers.get("user-agent") ?? "")) {
    return NextResponse.json({ ok: false, error: "Play at the Sitara by Vini booth" }, { status: 403 });
  }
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

    // Anti-cheat timing: a finished round can't arrive sooner than the round length after the session
    // was opened on the server (or, for an offline-queued round seen first with its score, after the
    // kiosk's own start time).
    const [existing] = await q`SELECT opened_at, completed_at FROM game_sessions WHERE id = ${p.id}`;
    let flagged: string | null = null;
    if (finished && !existing?.completed_at) {
      const opened = existing ? new Date(existing.opened_at).getTime() : Date.parse(p.startedAt);
      // Bombs cut Sparkle Catch rounds short (−3 s each), so allow it half the round length.
      const minSec = p.mode === "catch" ? durationFor(p.mode) * 0.5 : durationFor(p.mode) - 2;
      if (Date.now() - opened < minSec * 1000) flagged = "finished too fast";
      if (p.score! > MAX_PLAUSIBLE_SCORE) flagged = "score above plausible maximum";
    }
    const pctAllowed = flagged ? 0 : pct;

    await q`
      INSERT INTO game_sessions (id, player_id, mode, score, treasures, best_combo, duration_sec, discount_pct, started_at, completed_at, flagged)
      VALUES (${p.id}, ${player.id}, ${p.mode}, ${p.score}, ${p.gems}, ${p.bestCombo}, ${p.durationSec}, ${pctAllowed},
              ${p.startedAt}, ${finished ? new Date().toISOString() : null}, ${flagged})
      ON CONFLICT (id) DO UPDATE SET
        score        = COALESCE(game_sessions.score, EXCLUDED.score),
        treasures    = COALESCE(game_sessions.treasures, EXCLUDED.treasures),
        best_combo   = COALESCE(game_sessions.best_combo, EXCLUDED.best_combo),
        duration_sec = COALESCE(game_sessions.duration_sec, EXCLUDED.duration_sec),
        discount_pct = CASE WHEN game_sessions.completed_at IS NULL THEN EXCLUDED.discount_pct ELSE game_sessions.discount_pct END,
        completed_at = COALESCE(game_sessions.completed_at, EXCLUDED.completed_at),
        flagged      = COALESCE(game_sessions.flagged, EXCLUDED.flagged)
      WHERE game_sessions.player_id = EXCLUDED.player_id`;

    if (!finished) return NextResponse.json({ ok: true });

    // One coupon per customer (per mobile number). A better result upgrades the unused coupon;
    // otherwise the player keeps the coupon they already have.
    let coupon: { code: string; pct: number; redeemed?: boolean } | null = null;
    const [prev] = await q`SELECT id, code, discount_pct, redeemed_at FROM coupons WHERE player_id = ${player.id} ORDER BY discount_pct DESC, created_at ASC LIMIT 1`;
    if (pctAllowed > 0 && !prev) {
      const code = couponCode(p.id, pctAllowed);
      await q`
        INSERT INTO coupons (code, player_id, session_id, discount_pct)
        VALUES (${code}, ${player.id}, ${p.id}, ${pctAllowed})
        ON CONFLICT DO NOTHING`;
    } else if (pctAllowed > 0 && prev && !prev.redeemed_at && pctAllowed > prev.discount_pct) {
      await q`
        UPDATE coupons SET code = ${couponCode(p.id, pctAllowed)}, session_id = ${p.id}, discount_pct = ${pctAllowed}, created_at = now()
        WHERE id = ${prev.id}`;
    }
    const [c] = await q`SELECT id, code, discount_pct, redeemed_at, shopify_code FROM coupons WHERE player_id = ${player.id} ORDER BY discount_pct DESC LIMIT 1`;
    if (c) coupon = { code: c.code, pct: c.discount_pct, redeemed: !!c.redeemed_at };
    // Create/refresh the matching Shopify discount after replying, so the results screen isn't kept waiting.
    if (c && !c.redeemed_at && c.shopify_code !== c.code) after(() => syncCouponQuietly(c.id));

    const [rank] = await q`
      SELECT
        (SELECT count(*)::int FROM (
           SELECT max(score) AS s FROM game_sessions
           WHERE mode = ${p.mode} AND score IS NOT NULL AND flagged IS NULL AND player_id <> ${player.id}
           GROUP BY player_id) o
         WHERE o.s > ${p.score}) + 1 AS rank,
        (SELECT count(DISTINCT player_id)::int FROM game_sessions WHERE mode = ${p.mode} AND score IS NOT NULL AND flagged IS NULL) AS total`;
    const leaderboard = await topScores(p.mode, 10);
    return NextResponse.json({ ok: true, rank: flagged ? 0 : rank.rank, total: rank.total, leaderboard, coupon });
  } catch (e) {
    console.error("plays POST failed", e);
    return NextResponse.json({ ok: false, error: "Database unavailable" }, { status: 503 });
  }
}
