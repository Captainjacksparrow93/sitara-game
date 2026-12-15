import { NextResponse } from "next/server";
import { topScores } from "@/lib/db";
import { isMode } from "@/lib/modes";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const limit = Math.min(50, Math.max(1, Number(params.get("limit")) || 10));
  const m = params.get("mode");
  const mode = isMode(m) ? m : "catch";
  try {
    return NextResponse.json({ ok: true, mode, leaderboard: await topScores(mode, limit) });
  } catch (e) {
    console.error("leaderboard failed", e);
    return NextResponse.json({ ok: false, leaderboard: [] }, { status: 503 });
  }
}
