export type GemType = "diamond" | "sapphire" | "ruby" | "emerald" | "pearl" | "ring" | "star" | "bomb";

export type GemDef = {
  type: GemType;
  label: string;
  points: number;
  color: string; // used for particles + UI
  scale: number;
};

export const GEMS: Record<GemType, GemDef> = {
  diamond: { type: "diamond", label: "Diamond", points: 150, color: "#eef6ff", scale: 0.95 },
  ring: { type: "ring", label: "Gold Ring", points: 180, color: "#f3cf7a", scale: 0.95 },
  sapphire: { type: "sapphire", label: "Sapphire", points: 120, color: "#5b84ff", scale: 0.9 },
  ruby: { type: "ruby", label: "Ruby", points: 100, color: "#ff3d7f", scale: 0.85 },
  emerald: { type: "emerald", label: "Emerald", points: 100, color: "#2ee39a", scale: 0.85 },
  pearl: { type: "pearl", label: "Pearl", points: 80, color: "#fff4e6", scale: 0.72 },
  star: { type: "star", label: "Sitara Star", points: 400, color: "#ffd25e", scale: 1.05 },
  bomb: { type: "bomb", label: "Bomb", points: 0, color: "#ff5a1f", scale: 1 },
};

export const GEM_ORDER: GemType[] = ["diamond", "ring", "sapphire", "ruby", "emerald", "pearl", "star", "bomb"];
export const PRECIOUS: GemType[] = ["diamond", "ring", "sapphire", "ruby", "emerald", "pearl"];
/** Tiles used by Jewel Match (six clearly different shapes + colours). */
export const MATCH_TYPES: GemType[] = ["diamond", "ruby", "emerald", "sapphire", "pearl", "star"];

/** Spawn weights for Sparkle Catch. `progress` runs 0→1 over the round so it gets harder. */
export function pickGemType(progress: number, rush: boolean): GemType {
  const w: [GemType, number][] = [
    ["pearl", 18],
    ["ruby", 16],
    ["emerald", 16],
    ["sapphire", 13],
    ["diamond", 10 + (rush ? 10 : 0)],
    ["ring", 8 + (rush ? 6 : 0)],
    ["star", rush ? 0 : 3.2],
    ["bomb", rush ? 4 : 8 + progress * 14],
  ];
  const total = w.reduce((s, [, v]) => s + v, 0);
  let r = Math.random() * total;
  for (const [t, v] of w) {
    if ((r -= v) <= 0) return t;
  }
  return "pearl";
}
