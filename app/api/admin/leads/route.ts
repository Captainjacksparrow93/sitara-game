import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { ensureSchema, sql } from "@/lib/db";

export const dynamic = "force-dynamic";

function authorised(req: Request) {
  const expected = process.env.ADMIN_KEY;
  if (!expected) return false;
  const given = req.headers.get("x-admin-key") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** One row per lead (distinct phone). `?format=csv` downloads a spreadsheet-friendly file. */
export async function GET(req: Request) {
  if (!authorised(req)) return NextResponse.json({ ok: false, error: "Unauthorised" }, { status: 401 });
  await ensureSchema();
  const rows = (await sql()`
    SELECT DISTINCT ON (phone)
      phone, name, email, marketing_consent,
      count(*) OVER (PARTITION BY phone)::int         AS plays,
      max(score) OVER (PARTITION BY phone)            AS best_score,
      min(created_at) OVER (PARTITION BY phone)       AS first_seen,
      max(created_at) OVER (PARTITION BY phone)       AS last_seen
    FROM plays
    ORDER BY phone, created_at DESC`) as Record<string, unknown>[];
  const ts = (v: unknown) => new Date(v as string | Date).getTime() || 0;
  rows.sort((a, b) => ts(b.last_seen) - ts(a.last_seen));

  if (new URL(req.url).searchParams.get("format") === "csv") {
    const cols = ["name", "phone", "email", "marketing_consent", "plays", "best_score", "first_seen", "last_seen"];
    const esc = (v: unknown, col: string) => {
      let s = v instanceof Date ? v.toISOString() : String(v ?? "");
      // Phones are validated digits; guard free-text columns against spreadsheet formula injection.
      if (col !== "phone" && /^[=+\-@]/.test(s)) s = `'${s}`;
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c], c)).join(","))].join("\n");
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="sitara-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }
  return NextResponse.json({ ok: true, count: rows.length, leads: rows });
}
