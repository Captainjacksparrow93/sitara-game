import { NextResponse } from "next/server";
import { topScores } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const limit = Math.min(50, Math.max(1, Number(new URL(req.url).searchParams.get("limit")) || 10));
  try {
    return NextResponse.json({ ok: true, leaderboard: await topScores(limit) });
  } catch (e) {
    console.error("leaderboard failed", e);
    return NextResponse.json({ ok: false, leaderboard: [] }, { status: 503 });
  }
}
