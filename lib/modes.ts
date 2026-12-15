export type GameMode = "catch" | "toss" | "match";

export const MODES: Record<
  GameMode,
  {
    id: GameMode;
    title: string;
    verb: string;
    tagline: string;
    seconds: number;
  }
> = {
  catch: {
    id: "catch",
    title: "Sparkle Catch",
    verb: "Tap",
    tagline: "Tap the treasures flying toward you before they slip away.",
    seconds: 45,
  },
  toss: {
    id: "toss",
    title: "Royal Ring Toss",
    verb: "Swipe",
    tagline: "Flick golden rings onto the velvet stands. Farther stands, bigger points.",
    seconds: 45,
  },
  match: {
    id: "match",
    title: "Jewel Match",
    verb: "Match",
    tagline: "Swap neighbouring gems to line up three or more. Chain reactions multiply!",
    seconds: 60,
  },
};

export const MODE_ORDER: GameMode[] = ["catch", "toss", "match"];

export function isMode(v: unknown): v is GameMode {
  return v === "catch" || v === "toss" || v === "match";
}
