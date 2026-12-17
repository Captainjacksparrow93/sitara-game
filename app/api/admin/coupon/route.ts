import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { ensureSchema, sql } from "@/lib/db";
import { syncCouponQuietly } from "@/lib/shopify";

export const dynamic = "force-dynamic";

/** Mark a coupon as redeemed (or undo) – POST { code, redeemed } */
export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "Unauthorised" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { code?: string; redeemed?: boolean };
  const code = String(body.code ?? "").trim().toUpperCase();
  if (!/^SITARA\d{2}-[0-9A-F]{8}$/.test(code)) return NextResponse.json({ ok: false, error: "Invalid code" }, { status: 400 });
  await ensureSchema();
  const rows = await sql()`
    UPDATE coupons SET redeemed_at = ${body.redeemed === false ? null : new Date().toISOString()}
    WHERE code = ${code}
    RETURNING id, code, discount_pct, redeemed_at`;
  if (!rows.length) return NextResponse.json({ ok: false, error: "Coupon not found" }, { status: 404 });
  // Used at the counter → remove it from Shopify so it can't be used online too (Undo puts it back).
  await syncCouponQuietly(rows[0].id);
  return NextResponse.json({ ok: true, coupon: rows[0] });
}
