export type GemType = "diamond" | "sapphire" | "ruby" | "emerald" | "pearl" | "star" | "onyx";

export type GemDef = {
  type: GemType;
  label: string;
  points: number;
  color: string; // used for particles + UI
  scale: number;
  hint: string;
};

export const GEMS: Record<GemType, GemDef> = {
  diamond: { type: "diamond", label: "Diamond", points: 100, color: "#e8f4ff", scale: 0.95, hint: "The brightest catch" },
  sapphire: { type: "sapphire", label: "Sapphire", points: 80, color: "#4f7dff", scale: 0.9, hint: "" },
  ruby: { type: "ruby", label: "Ruby", points: 60, color: "#ff2d6f", scale: 0.85, hint: "" },
  emerald: { type: "emerald", label: "Emerald", points: 60, color: "#22e28c", scale: 0.85, hint: "" },
  pearl: { type: "pearl", label: "Pearl", points: 40, color: "#fff1dc", scale: 0.7, hint: "" },
  star: { type: "star", label: "Sitara Star", points: 250, color: "#ffcc4d", scale: 1.05, hint: "Starts a Sitara Rush – double points!" },
  onyx: { type: "onyx", label: "Cursed Onyx", points: 0, color: "#ff2244", scale: 0.95, hint: "Avoid! Costs 3 seconds" },
};

export const GEM_ORDER: GemType[] = ["diamond", "sapphire", "ruby", "emerald", "pearl", "star", "onyx"];
export const PRECIOUS: GemType[] = ["diamond", "sapphire", "ruby", "emerald", "pearl"];

/** Spawn weights. `progress` runs 0→1 over the round so it gets harder. */
export function pickGemType(progress: number, rush: boolean): GemType {
  const w: [GemType, number][] = [
    ["pearl", 22],
    ["ruby", 18],
    ["emerald", 18],
    ["sapphire", 14],
    ["diamond", 10 + (rush ? 10 : 0)],
    ["star", rush ? 0 : 3.2],
    ["onyx", rush ? 4 : 8 + progress * 14],
  ];
  const total = w.reduce((s, [, v]) => s + v, 0);
  let r = Math.random() * total;
  for (const [t, v] of w) {
    if ((r -= v) <= 0) return t;
  }
  return "pearl";
}
