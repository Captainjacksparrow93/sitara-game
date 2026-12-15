import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminConfigured, checkCredentials, createSessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!adminConfigured()) {
    return NextResponse.json({ ok: false, error: "Set ADMIN_EMAIL and ADMIN_PASSWORD in Vercel first." }, { status: 503 });
  }
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  if (!checkCredentials(String(body.email ?? ""), String(body.password ?? ""))) {
    await new Promise((r) => setTimeout(r, 700)); // slow down guessing
    return NextResponse.json({ ok: false, error: "Wrong email or password" }, { status: 401 });
  }
  const { token, maxAge } = createSessionToken();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  });
  return res;
}
