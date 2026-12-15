import { NextResponse } from "next/server";
import { ensureSchema, sql, topScores } from "@/lib/db";
import { parsePlay } from "@/lib/validate";

export const dynamic = "force-dynamic";

/**
 * Idempotent upsert of one play (registration + optional final score).
 * The kiosk may call this several times for the same id (e.g. when replaying its offline queue).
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

  try {
    await ensureSchema();
    const q = sql();
    await q`
      INSERT INTO plays (id, name, phone, email, marketing_consent, score, gems, best_combo, duration_sec, created_at, completed_at)
      VALUES (${p.id}, ${p.name}, ${p.phoneE164}, ${p.email}, ${p.consent}, ${p.score}, ${p.gems}, ${p.bestCombo},
              ${p.durationSec}, ${p.startedAt}, ${p.score === null ? null : new Date().toISOString()})
      ON CONFLICT (id) DO UPDATE SET
        name              = EXCLUDED.name,
        email             = COALESCE(EXCLUDED.email, plays.email),
        marketing_consent = EXCLUDED.marketing_consent OR plays.marketing_consent,
        score             = COALESCE(plays.score, EXCLUDED.score),
        gems              = COALESCE(plays.gems, EXCLUDED.gems),
        best_combo        = COALESCE(plays.best_combo, EXCLUDED.best_combo),
        duration_sec      = COALESCE(plays.duration_sec, EXCLUDED.duration_sec),
        completed_at      = COALESCE(plays.completed_at, EXCLUDED.completed_at)`;

    if (p.score === null) return NextResponse.json({ ok: true });

    const [rankRow] = await q`
      SELECT
        (SELECT count(*)::int FROM (
           SELECT max(score) AS s FROM plays
           WHERE score IS NOT NULL AND phone <> ${p.phoneE164}
           GROUP BY phone) o WHERE o.s > ${p.score}) + 1 AS rank,
        (SELECT count(DISTINCT phone)::int FROM plays WHERE score IS NOT NULL) AS total`;
    const leaderboard = await topScores(10);
    return NextResponse.json({ ok: true, rank: rankRow.rank, total: rankRow.total, leaderboard });
  } catch (e) {
    console.error("plays POST failed", e);
    return NextResponse.json({ ok: false, error: "Database unavailable" }, { status: 503 });
  }
}
