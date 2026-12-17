import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { ensureSchema, sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const VIEWS = {
  players: [
    "name", "phone", "email", "marketing_consent", "games_played",
    "best_catch", "best_toss", "best_match", "best_discount", "first_seen", "last_played",
  ],
  sessions: ["started_at", "name", "phone", "mode", "score", "treasures", "best_combo", "discount_pct", "coupon_code", "completed_at"],
  coupons: ["code", "discount_pct", "name", "phone", "email", "mode", "score", "created_at", "redeemed_at", "redeemed_order", "shopify"],
} as const;
type View = keyof typeof VIEWS;

async function load(view: View) {
  const q = sql();
  if (view === "players") {
    return q`
      SELECT p.name, p.phone, p.email, p.marketing_consent,
             count(s.id)::int AS games_played,
             max(s.score) FILTER (WHERE s.mode = 'catch') AS best_catch,
             max(s.score) FILTER (WHERE s.mode = 'toss')  AS best_toss,
             max(s.score) FILTER (WHERE s.mode = 'match') AS best_match,
             COALESCE(max(s.discount_pct), 0)              AS best_discount,
             p.created_at AS first_seen,
             max(s.started_at) AS last_played
      FROM players p LEFT JOIN game_sessions s ON s.player_id = p.id
      GROUP BY p.id
      ORDER BY last_played DESC NULLS LAST`;
  }
  if (view === "sessions") {
    return q`
      SELECT s.started_at, p.name, p.phone, s.mode, s.score, s.treasures, s.best_combo, s.discount_pct,
             c.code AS coupon_code, s.completed_at
      FROM game_sessions s
      JOIN players p ON p.id = s.player_id
      LEFT JOIN coupons c ON c.session_id = s.id
      ORDER BY s.started_at DESC
      LIMIT 5000`;
  }
  return q`
    SELECT c.code, c.discount_pct, p.name, p.phone, p.email, s.mode, s.score, c.created_at, c.redeemed_at, c.redeemed_order,
      CASE WHEN c.redeemed_order IS NOT NULL THEN 'Used online'
           WHEN c.redeemed_at IS NOT NULL THEN 'Used at counter'
           WHEN c.shopify_error IS NOT NULL THEN 'Not synced: ' || c.shopify_error
           WHEN c.shopify_id IS NOT NULL AND c.shopify_code = c.code THEN 'Live in store'
           ELSE 'Pending' END AS shopify
    FROM coupons c
    JOIN players p ON p.id = c.player_id
    JOIN game_sessions s ON s.id = c.session_id
    ORDER BY c.created_at DESC`;
}

/** GET /api/admin/data?view=players|sessions|coupons[&format=csv] */
export async function GET(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "Unauthorised" }, { status: 401 });
  const params = new URL(req.url).searchParams;
  const v = params.get("view") ?? "players";
  if (!(v in VIEWS)) return NextResponse.json({ ok: false, error: "Unknown view" }, { status: 400 });
  const view = v as View;
  await ensureSchema();
  const rows = (await load(view)) as Record<string, unknown>[];

  if (params.get("format") === "csv") {
    const cols = VIEWS[view];
    const esc = (val: unknown, col: string) => {
      let s = val instanceof Date ? val.toISOString() : String(val ?? "");
      // Phones are validated digits; guard free-text columns against spreadsheet formula injection.
      if (col !== "phone" && /^[=+\-@]/.test(s)) s = `'${s}`;
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c], c)).join(","))].join("\n");
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="sitara-${view}-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const [stats] = await sql()`
    SELECT (SELECT count(*)::int FROM players) AS players,
           (SELECT count(*)::int FROM game_sessions WHERE score IS NOT NULL) AS games,
           (SELECT count(*)::int FROM players WHERE marketing_consent) AS opted_in,
           (SELECT count(*)::int FROM coupons) AS coupons,
           (SELECT count(*)::int FROM coupons WHERE redeemed_at IS NOT NULL) AS redeemed`;
  return NextResponse.json({ ok: true, view, columns: VIEWS[view], rows, stats });
}
