import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "sbv_admin";
const TTL_SEC = 12 * 60 * 60;

function secret() {
  const email = process.env.ADMIN_EMAIL;
  const pass = process.env.ADMIN_PASSWORD;
  if (!email || !pass) return null;
  // Changing the password automatically signs everyone out.
  return createHash("sha256")
    .update(`${process.env.ADMIN_SESSION_SECRET ?? ""}|${email.toLowerCase()}|${pass}`)
    .digest();
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function adminConfigured() {
  return secret() !== null;
}

export function checkCredentials(email: string, password: string) {
  const e = process.env.ADMIN_EMAIL ?? "";
  const p = process.env.ADMIN_PASSWORD ?? "";
  if (!e || !p) return false;
  // Evaluate both so timing doesn't reveal which one was wrong.
  const okEmail = safeEqual(email.trim().toLowerCase(), e.trim().toLowerCase());
  const okPass = safeEqual(password, p);
  return okEmail && okPass;
}

export function createSessionToken() {
  const key = secret();
  if (!key) throw new Error("Admin not configured");
  const exp = Math.floor(Date.now() / 1000) + TTL_SEC;
  const sig = createHmac("sha256", key).update(String(exp)).digest("base64url");
  return { token: `${exp}.${sig}`, maxAge: TTL_SEC };
}

export function isAdmin(req: Request) {
  const key = secret();
  if (!key) return false;
  const cookie = req.headers.get("cookie") ?? "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const expected = createHmac("sha256", key).update(exp).digest("base64url");
  return safeEqual(sig, expected);
}
