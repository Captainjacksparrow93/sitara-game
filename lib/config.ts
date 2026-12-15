// Central, event-tunable settings. NEXT_PUBLIC_* values are baked in at build time,
// so change them in Vercel → Settings → Environment Variables and redeploy.

export const GAME = {
  /** Length of one round, in seconds. */
  durationSec: clampInt(process.env.NEXT_PUBLIC_GAME_SECONDS, 45, 20, 180),
  /** Country calling code shown in front of the phone field. */
  countryCode: process.env.NEXT_PUBLIC_COUNTRY_CODE || "+91",
  /** Show the built-in on-screen keyboard (for touch panels without an OS keyboard). */
  onScreenKeyboard: process.env.NEXT_PUBLIC_ONSCREEN_KEYBOARD !== "false",
  /** Seconds of no touches on the form / how-to screen before returning to the attract loop. */
  idleResetSec: 75,
  /** Seconds the results screen stays up before returning to the attract loop. */
  resultsResetSec: 35,
  /** Brand name shown in consent copy. */
  brand: "Sitara by Winnie",
};

/** Score tiers shown on the results screen. Highest first. Staff can honour these at the booth. */
export const REWARDS: { min: number; title: string; note: string }[] = [
  { min: 9000, title: "Diamond Muse", note: "Legendary! Show this screen to our team for a special surprise." },
  { min: 6000, title: "Ruby Radiance", note: "Brilliant! Show this screen to our team to claim your gift." },
  { min: 3000, title: "Emerald Glow", note: "Beautifully done! Ask our team about your exclusive offer." },
  { min: 0, title: "Pearl Shimmer", note: "Thank you for playing! Our team has something sparkly for you." },
];

export function rewardFor(score: number) {
  return REWARDS.find((r) => score >= r.min) ?? REWARDS[REWARDS.length - 1];
}

function clampInt(v: string | undefined, def: number, min: number, max: number) {
  const n = Number.parseInt(v ?? "", 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}
