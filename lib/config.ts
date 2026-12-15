// Central, event-tunable settings. NEXT_PUBLIC_* values are baked in at build time,
// so change them in Vercel → Settings → Environment Variables and redeploy.
import { MODES, type GameMode } from "./modes";

export const GAME = {
  /** Optional override for every mode's round length, in seconds. */
  durationOverride: clampInt(process.env.NEXT_PUBLIC_GAME_SECONDS, 0, 20, 180),
  /** Country calling code shown in front of the phone field. */
  countryCode: process.env.NEXT_PUBLIC_COUNTRY_CODE || "+91",
  /** Show the built-in on-screen keyboard (for touch panels without an OS keyboard). */
  onScreenKeyboard: process.env.NEXT_PUBLIC_ONSCREEN_KEYBOARD !== "false",
  /** Seconds of no touches on the form / menus before returning to the attract loop. */
  idleResetSec: 75,
  /** Seconds the results screen stays up before returning to the attract loop. */
  resultsResetSec: 35,
  brand: "Sitara by Vini",
  instagram: "@sitarabyvini",
};

export function durationFor(mode: GameMode) {
  return GAME.durationOverride || MODES[mode].seconds;
}

/** Score milestones that unlock a discount coupon. Same in every game mode. */
export const MILESTONES = [
  { score: 10_000, pct: 10 },
  { score: 20_000, pct: 20 },
] as const;

export const MILESTONE_MAX = MILESTONES[MILESTONES.length - 1].score;

export function discountFor(score: number): number {
  let pct = 0;
  for (const m of MILESTONES) if (score >= m.score) pct = m.pct;
  return pct;
}

/** Highest score a real round can plausibly reach. Anything above is held back as tampering. */
export const MAX_PLAUSIBLE_SCORE = 40_000;

/** Coupon code derived from the game-session id, so it works even while the kiosk is offline. */
export function couponCode(sessionId: string, pct: number) {
  return `SITARA${pct}-${sessionId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

function clampInt(v: string | undefined, def: number, min: number, max: number) {
  const n = Number.parseInt(v ?? "", 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}
