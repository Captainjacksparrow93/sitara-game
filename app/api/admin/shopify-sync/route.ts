import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { ensureSchema, sql } from "@/lib/db";
import { shopifyConfigured, syncCoupon } from "@/lib/shopify";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Push every unused coupon that isn't in Shopify yet (or changed) – also retries earlier failures. */
export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "Unauthorised" }, { status: 401 });
  if (!shopifyConfigured()) return NextResponse.json({ ok: false, error: "Shopify is not connected (set SHOPIFY_STORE and SHOPIFY_CLIENT_ID / SHOPIFY_CLIENT_SECRET)" }, { status: 400 });
  await ensureSchema();
  const rows = await sql()`
    SELECT id FROM coupons
    WHERE redeemed_at IS NULL AND (shopify_id IS NULL OR shopify_code IS DISTINCT FROM code)
    ORDER BY created_at LIMIT 40`;
  let synced = 0;
  const errors: string[] = [];
  for (const r of rows) {
    try {
      if ((await syncCoupon(r.id)) === "created") synced++;
    } catch (e) {
      errors.push(String(e).slice(0, 200));
    }
  }
  const [left] = await sql()`SELECT count(*)::int AS n FROM coupons WHERE redeemed_at IS NULL AND (shopify_id IS NULL OR shopify_code IS DISTINCT FROM code)`;
  return NextResponse.json({ ok: errors.length === 0, synced, remaining: left.n, errors: errors.slice(0, 3) });
}
