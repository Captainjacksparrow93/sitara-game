// Tiny mutable channel between game logic and 3D effects, so per-frame work never touches React state.
import type { Vector3 } from "three";

export type Burst = { pos: Vector3; color: string; count: number; power: number };

export const fx = {
  bursts: [] as Burst[],
  shake: 0,
  /** World speed for the star tunnel (units/sec). */
  speed: 6,
};
