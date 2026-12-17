import { NextResponse } from "next/server";
import { ensureSchema, sql } from "@/lib/db";
import { verifyWebhook } from "@/lib/shopify";

export const dynamic = "force-dynamic";

/**
 * Shopify "Order creation" webhook: when an order uses a game coupon, mark it redeemed here,
 * so the admin page shows it as used and it can't also be used at the counter.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("x-shopify-hmac-sha256"))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  let order: { name?: string; discount_codes?: { code?: string }[] };
  try {
    order = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const codes = (order.discount_codes ?? [])
    .map((d) => String(d.code ?? "").trim().toUpperCase())
    .filter((c) => /^SITARA\d{2}-[0-9A-F]{8}$/.test(c));
  if (codes.length) {
    await ensureSchema();
    for (const code of codes) {
      // Keep shopify_id: the Shopify code is now used up, so there is nothing to remove there.
      await sql()`UPDATE coupons SET redeemed_at = now(), redeemed_order = ${order.name ?? null}
                  WHERE code = ${code} AND redeemed_at IS NULL`;
    }
  }
  return NextResponse.json({ ok: true });
}
