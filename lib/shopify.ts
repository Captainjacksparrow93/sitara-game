import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

/**
 * Shopify link: every coupon the game issues is also created in the Shopify store as a discount code
 * that only that player's customer account can use, once. Orders that use it mark it redeemed here.
 *
 * Env (Vercel → Settings → Environment Variables):
 *   SHOPIFY_STORE           the store's myshopify domain, e.g. sitarabyvini.myshopify.com
 *   SHOPIFY_ADMIN_TOKEN     Admin API access token of a custom app (scopes: write_discounts, read_customers, write_customers)
 *   SHOPIFY_WEBHOOK_SECRET  signing secret for the "Order creation" webhook → https://<game-domain>/api/shopify/orders
 *   SHOPIFY_COUPON_DAYS     optional: days a coupon stays valid online (default 30, 0 = no expiry)
 */
const API_VERSION = process.env.SHOPIFY_API_VERSION || "2025-10";

export function shopifyConfigured() {
  return !!(process.env.SHOPIFY_STORE && process.env.SHOPIFY_ADMIN_TOKEN);
}

async function gql<T = Record<string, unknown>>(query: string, variables: Record<string, unknown>): Promise<T> {
  const store = process.env.SHOPIFY_STORE!.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const res = await fetch(`https://${store}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": process.env.SHOPIFY_ADMIN_TOKEN! },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; errors?: unknown };
  if (!res.ok || json.errors) throw new Error(`Shopify ${res.status}: ${JSON.stringify(json.errors ?? json).slice(0, 400)}`);
  return json.data as T;
}

function userErrors(payload: { userErrors?: { message: string }[] } | undefined) {
  const errs = payload?.userErrors ?? [];
  if (errs.length) throw new Error(`Shopify: ${errs.map((e) => e.message).join("; ")}`);
}

type Person = { name: string; phone: string; email: string | null };

async function findCustomer(p: Person): Promise<string | null> {
  const terms = [`phone:${JSON.stringify(p.phone)}`];
  if (p.email) terms.unshift(`email:${JSON.stringify(p.email)}`);
  for (const t of terms) {
    const d = await gql<{ customers: { nodes: { id: string }[] } }>(
      `query($q: String!) { customers(first: 1, query: $q) { nodes { id } } }`,
      { q: t },
    );
    if (d.customers.nodes[0]) return d.customers.nodes[0].id;
  }
  return null;
}

/** The player's Shopify customer: matched by email, then phone; created if they don't have an account yet. */
async function customerFor(p: Person): Promise<string> {
  const found = await findCustomer(p);
  if (found) return found;
  const [firstName, ...rest] = p.name.trim().split(/\s+/);
  const d = await gql<{ customerCreate: { customer: { id: string } | null; userErrors: { message: string }[] } }>(
    `mutation($input: CustomerInput!) { customerCreate(input: $input) { customer { id } userErrors { message } } }`,
    { input: { firstName, lastName: rest.join(" ") || undefined, phone: p.phone, email: p.email || undefined, tags: ["sitara-game"] } },
  );
  if (!d.customerCreate.customer) {
    // Created meanwhile (e.g. a race) – look it up once more before giving up.
    const again = await findCustomer(p);
    if (again) return again;
    userErrors(d.customerCreate);
  }
  return d.customerCreate.customer!.id;
}

async function createDiscount(code: string, pct: number, customerId: string): Promise<string> {
  const days = Number.parseInt(process.env.SHOPIFY_COUPON_DAYS ?? "30", 10);
  const base = {
    title: `Sitara game ${pct}% – ${code}`,
    code,
    startsAt: new Date().toISOString(),
    endsAt: days > 0 ? new Date(Date.now() + days * 86400_000).toISOString() : null,
    customerGets: { value: { percentage: pct / 100 }, items: { all: true } },
    appliesOncePerCustomer: true,
    usageLimit: 1,
  };
  const mutation = `mutation($d: DiscountCodeBasicInput!) {
    discountCodeBasicCreate(basicCodeDiscount: $d) { codeDiscountNode { id } userErrors { message } } }`;
  type R = { discountCodeBasicCreate: { codeDiscountNode: { id: string } | null; userErrors: { message: string }[] } };
  let d: R;
  try {
    d = await gql<R>(mutation, { d: { ...base, context: { customers: { add: [customerId] } } } });
  } catch (e) {
    // Older API versions use customerSelection instead of context.
    if (!/context/i.test(String(e))) throw e;
    d = await gql<R>(mutation, { d: { ...base, customerSelection: { customers: { add: [customerId] } } } });
  }
  userErrors(d.discountCodeBasicCreate);
  return d.discountCodeBasicCreate.codeDiscountNode!.id;
}

async function deleteDiscount(id: string) {
  const d = await gql<{ discountCodeDelete: { userErrors: { message: string }[] } }>(
    `mutation($id: ID!) { discountCodeDelete(id: $id) { deletedCodeDiscountId userErrors { message } } }`,
    { id },
  );
  // Already gone in Shopify is fine.
  const errs = d.discountCodeDelete.userErrors.filter((e) => !/not exist|not found/i.test(e.message));
  userErrors({ userErrors: errs });
}

/**
 * Bring one player's coupon in Shopify in line with the database:
 * unused → a live Shopify code for that customer; redeemed (at the counter) → removed from Shopify;
 * upgraded to a better discount → the old Shopify code replaced by the new one.
 */
export async function syncCoupon(couponId: string): Promise<"skipped" | "created" | "removed" | "unchanged"> {
  if (!shopifyConfigured()) return "skipped";
  const q = sql();
  const [c] = await q`
    SELECT c.id, c.code, c.discount_pct, c.redeemed_at, c.shopify_id, c.shopify_code, p.name, p.phone, p.email
    FROM coupons c JOIN players p ON p.id = c.player_id WHERE c.id = ${couponId}`;
  if (!c) return "skipped";

  if (c.redeemed_at) {
    if (!c.shopify_id) return "unchanged";
    await deleteDiscount(c.shopify_id);
    await q`UPDATE coupons SET shopify_id = NULL, shopify_code = NULL, shopify_error = NULL WHERE id = ${c.id}`;
    return "removed";
  }
  if (c.shopify_id && c.shopify_code === c.code) return "unchanged";
  try {
    if (c.shopify_id) await deleteDiscount(c.shopify_id);
    const customer = await customerFor({ name: c.name, phone: c.phone, email: c.email });
    const id = await createDiscount(c.code, c.discount_pct, customer);
    await q`UPDATE coupons SET shopify_id = ${id}, shopify_code = ${c.code}, shopify_error = NULL WHERE id = ${c.id}`;
    return "created";
  } catch (e) {
    await q`UPDATE coupons SET shopify_error = ${String(e).slice(0, 300)} WHERE id = ${c.id}`;
    throw e;
  }
}

/** Never let a Shopify problem break the game: log it; the admin "Sync to Shopify" button retries. */
export async function syncCouponQuietly(couponId: string) {
  try {
    await syncCoupon(couponId);
  } catch (e) {
    console.error("Shopify coupon sync failed", couponId, e);
  }
}

export function verifyWebhook(rawBody: string, hmacHeader: string | null) {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET;
  if (!secret || !hmacHeader) return false;
  const digest = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  const a = Buffer.from(digest);
  const b = Buffer.from(hmacHeader);
  return a.length === b.length && timingSafeEqual(a, b);
}
