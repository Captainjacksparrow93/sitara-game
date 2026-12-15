"use client";
// Offline-first lead saving. Every play is written to localStorage first, then sent to the API.
// If the venue Wi-Fi drops, nothing is lost: the queue retries in the background until it succeeds.
import type { LeaderRow } from "./db";
import type { GameMode } from "./modes";

export type PlayPayload = {
  id: string;
  /** Omitted for the registration-only save. */
  mode?: GameMode;
  name: string;
  phone: string;
  countryCode: string;
  email: string | null;
  consent: boolean;
  startedAt: string;
  score?: number;
  gems?: number;
  bestCombo?: number;
  durationSec?: number;
};

export type ScoreResult = {
  rank: number;
  total: number;
  leaderboard: LeaderRow[];
  coupon: { code: string; pct: number; redeemed?: boolean } | null;
};

const KEY = "sitara.pendingPlays.v1";
const LB_KEY = "sitara.leaderboard.v2.";

function readQueue(): Record<string, PlayPayload> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}
function writeQueue(q: Record<string, PlayPayload>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(q));
  } catch {
    /* storage full – ignore */
  }
}

export function pendingCount() {
  return typeof window === "undefined" ? 0 : Object.keys(readQueue()).length;
}

async function send(p: PlayPayload): Promise<{ ok: boolean; data?: ScoreResult; permanent?: boolean }> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch("/api/plays", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(p),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) return { ok: true, data: json.rank ? json : undefined };
    // 400 = bad data – retrying will never help, so drop it.
    return { ok: false, permanent: res.status === 400 };
  } catch {
    return { ok: false };
  }
}

/** Queue + send. Resolves with rank/leaderboard when online and the payload includes a score. */
export async function savePlay(p: PlayPayload): Promise<ScoreResult | null> {
  const q = readQueue();
  q[p.id] = { ...q[p.id], ...p };
  writeQueue(q);
  const r = await send(q[p.id]);
  if (r.ok || r.permanent) {
    const q2 = readQueue();
    delete q2[p.id];
    writeQueue(q2);
  }
  if (r.data?.leaderboard && p.mode) cacheLeaderboard(p.mode, r.data.leaderboard);
  return r.data ?? null;
}

let flushing = false;
export async function flushQueue() {
  if (flushing || typeof window === "undefined") return;
  flushing = true;
  try {
    for (const p of Object.values(readQueue())) {
      const r = await send(p);
      if (r.ok || r.permanent) {
        const q = readQueue();
        delete q[p.id];
        writeQueue(q);
      } else break; // still offline
    }
  } finally {
    flushing = false;
  }
}

export function startBackgroundSync() {
  void flushQueue();
  const id = window.setInterval(() => void flushQueue(), 20_000);
  const onOnline = () => void flushQueue();
  window.addEventListener("online", onOnline);
  return () => {
    clearInterval(id);
    window.removeEventListener("online", onOnline);
  };
}

export function cacheLeaderboard(mode: GameMode, rows: LeaderRow[]) {
  try {
    localStorage.setItem(LB_KEY + mode, JSON.stringify(rows));
  } catch {}
}
export function cachedLeaderboard(mode: GameMode): LeaderRow[] {
  try {
    return JSON.parse(localStorage.getItem(LB_KEY + mode) || "[]");
  } catch {
    return [];
  }
}

export async function fetchLeaderboard(mode: GameMode, limit = 10): Promise<LeaderRow[]> {
  try {
    const res = await fetch(`/api/leaderboard?mode=${mode}&limit=${limit}`, { cache: "no-store" });
    const json = await res.json();
    if (json.ok) {
      cacheLeaderboard(mode, json.leaderboard);
      return json.leaderboard;
    }
  } catch {}
  return cachedLeaderboard(mode);
}
