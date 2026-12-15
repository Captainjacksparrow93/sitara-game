"use client";
import { create } from "zustand";
import type { GameMode } from "./modes";

export type Phase = "attract" | "register" | "choose" | "howto" | "countdown" | "playing" | "results";

export type Player = { name: string; phone: string; email: string; consent: boolean };

export type Popup = { id: number; x: number; y: number; text: string; color: string; big?: boolean };

type GameState = {
  phase: Phase;
  mode: GameMode;
  player: Player | null;
  playId: string | null;
  startedAt: string | null;

  score: number;
  combo: number;
  bestCombo: number;
  gems: number;
  timeLeft: number;
  rushActive: boolean;
  banner: string | null;
  flash: number;
  popups: Popup[];

  setPhase: (p: Phase) => void;
  setMode: (m: GameMode) => void;
  register: (p: Player) => void;
  newRound: () => void;
  addPoints: (pts: number, combo: number) => void;
  breakCombo: () => void;
  hitBad: (penalty?: number) => void;
  setTime: (t: number) => void;
  setRush: (r: boolean) => void;
  setBanner: (b: string | null) => void;
  popup: (p: Omit<Popup, "id">) => void;
  removePopup: (id: number) => void;
  reset: () => void;
};

let popupId = 0;

export const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });

const roundDefaults = {
  score: 0,
  combo: 0,
  bestCombo: 0,
  gems: 0,
  timeLeft: 0,
  rushActive: false,
  banner: null as string | null,
  popups: [] as Popup[],
};

export const useGame = create<GameState>((set) => ({
  phase: "attract",
  mode: "catch",
  player: null,
  playId: null,
  startedAt: null,
  flash: 0,
  ...roundDefaults,

  setPhase: (phase) => set({ phase }),
  setMode: (mode) => set({ mode }),
  register: (player) => set({ player }),
  newRound: () => set({ ...roundDefaults, playId: uuid(), startedAt: new Date().toISOString() }),
  addPoints: (pts, combo) =>
    set((s) => ({ score: s.score + pts, combo, bestCombo: Math.max(s.bestCombo, combo), gems: s.gems + 1 })),
  breakCombo: () => set({ combo: 0 }),
  hitBad: (penalty = 0) => set((s) => ({ combo: 0, flash: s.flash + 1, score: Math.max(0, s.score - penalty) })),
  setTime: (timeLeft) => set({ timeLeft }),
  setRush: (rushActive) => set({ rushActive }),
  setBanner: (banner) => set({ banner }),
  popup: (p) => set((s) => ({ popups: [...s.popups.slice(-14), { ...p, id: ++popupId }] })),
  removePopup: (id) => set((s) => ({ popups: s.popups.filter((p) => p.id !== id) })),
  reset: () => set({ phase: "attract", player: null, playId: null, startedAt: null, ...roundDefaults }),
}));

/** Combo multiplier: ×2 after 8 in a row, ×3 after 16, ×4 (max) after 24. Kept slow on purpose so the
 *  10k / 20k discount milestones stay competitive. */
export function multiplierFor(combo: number, cap = 4) {
  return Math.min(cap, 1 + Math.floor(combo / 8));
}
