"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { GEMS, GEM_ORDER, PRECIOUS, pickGemType, type GemType } from "@/lib/gems";
import { multiplierFor, useGame } from "@/lib/store";
import { addTime, round } from "@/lib/round";
import { fx } from "@/lib/fx";
import { sfx } from "@/lib/audio";
import { getGemAssets } from "./gemAssets";
import { GemModel } from "./GemModel";

const POOL = 32;
const SPAWN_Z = -60;
const PASS_Z = 6.5;
const RUSH_SEC = 6;
const BOMB_PENALTY = 3; // seconds
export const BOMB_POINTS = 300;

type Gem = {
  active: boolean;
  dying: number;
  type: GemType;
  pos: THREE.Vector3;
  speed: number;
  spin: THREE.Vector3;
  wobble: number;
  scale: number;
};

const tmp = new THREE.Vector3();

/** Sparkle Catch: treasures fly out of the velvet night toward the player – tap to collect, avoid bombs. */
export function CatchGame() {
  const assets = getGemAssets();
  const { camera, gl, size } = useThree();
  const groups = useRef<(THREE.Group | null)[]>([]);
  const gems = useRef<Gem[]>(
    Array.from({ length: POOL }, () => ({
      active: false,
      dying: 0,
      type: "pearl" as GemType,
      pos: new THREE.Vector3(),
      speed: 0,
      spin: new THREE.Vector3(),
      wobble: 0,
      scale: 1,
    })),
  );
  const st = useRef({ spawnIn: 0.2, rushUntil: 0, combo: 0 });

  useEffect(() => () => void (fx.speed = 6), []);

  // Touch picking in screen space – far more forgiving than mesh raycasts for fast-moving targets.
  useEffect(() => {
    const el = gl.domElement;
    const onDown = (e: PointerEvent) => {
      if (!round.running) return;
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const fovRad = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180;
      const pxPerUnitAt1 = rect.height / 2 / Math.tan(fovRad / 2);

      let best: Gem | null = null;
      let bestScore = Infinity;
      for (const g of gems.current) {
        if (!g.active || g.dying > 0) continue;
        tmp.copy(g.pos).project(camera);
        if (tmp.z > 1) continue;
        const sx = ((tmp.x + 1) / 2) * rect.width;
        const sy = ((1 - tmp.y) / 2) * rect.height;
        const dist = camera.position.distanceTo(g.pos);
        const radiusPx = (assets.hitRadius[g.type] * g.scale * pxPerUnitAt1) / dist;
        // Bombs get a tighter hit area so near-misses aren't punished.
        const reach = g.type === "bomb" ? radiusPx * 1.05 : Math.max(radiusPx * 1.35, 46);
        const d = Math.hypot(sx - px, sy - py);
        if (d > reach) continue;
        const score = d / reach - g.pos.z * 0.002 + (g.type === "bomb" ? 0.35 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = g;
        }
      }
      if (!best) {
        // Empty taps break the combo, so careful aim beats frantic tapping.
        if (st.current.combo > 0) {
          st.current.combo = 0;
          useGame.getState().breakCombo();
          sfx.miss();
        }
        return;
      }
      hit(best, rect.left + px, rect.top + py);
    };
    el.addEventListener("pointerdown", onDown);
    return () => el.removeEventListener("pointerdown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, camera]);

  function hit(g: Gem, x: number, y: number) {
    const s = st.current;
    const store = useGame.getState();
    g.dying = 0.0001;
    const def = GEMS[g.type];

    if (g.type === "bomb") {
      s.combo = 0;
      addTime(-BOMB_PENALTY);
      store.hitBad(BOMB_POINTS);
      store.popup({ x, y, text: `BOOM! −${BOMB_PENALTY}s −${BOMB_POINTS}`, color: "#ff6a3d", big: true });
      fx.shake = 1;
      fx.bursts.push({ pos: g.pos.clone(), color: "#ff5a1f", count: 60, power: 12 });
      fx.bursts.push({ pos: g.pos.clone(), color: "#ffd25e", count: 60, power: 6 });
      sfx.bomb();
      return;
    }

    s.combo += 1;
    const rush = round.elapsed < s.rushUntil;
    const mult = multiplierFor(s.combo) * (rush ? 2 : 1);
    const pts = def.points * mult;
    store.addPoints(pts, s.combo);
    store.popup({ x, y, text: `+${pts}`, color: def.color, big: g.type === "star" || mult >= 4 });
    fx.bursts.push({ pos: g.pos.clone(), color: def.color, count: 60, power: g.type === "star" ? 14 : 8 });

    if (g.type === "star") {
      s.rushUntil = round.elapsed + RUSH_SEC;
      store.setRush(true);
      sfx.star();
    } else {
      sfx.collect(s.combo);
    }
  }

  function spawn(progress: number, rush: boolean) {
    const g = gems.current.find((x) => !x.active);
    if (!g) return;
    const cam = camera as THREE.PerspectiveCamera;
    const d = cam.position.z + 1;
    const halfH = Math.tan((cam.fov * Math.PI) / 360) * d;
    const halfW = halfH * (size.width / size.height);
    g.type = pickGemType(progress, rush);
    g.scale = GEMS[g.type].scale * (size.width < size.height ? 1.1 : 1);
    // Keep clear of the HUD and milestone bar across the top.
    g.pos.set((Math.random() * 2 - 1) * halfW * 0.85, -halfH * 0.8 + Math.random() * halfH * 1.3, SPAWN_Z);
    g.speed = (13 + progress * 11) * (0.85 + Math.random() * 0.3) * (rush ? 1.2 : 1);
    g.spin.set(Math.random() * 2 - 1, 0.8 + Math.random() * 1.6, Math.random() * 2 - 1);
    g.wobble = Math.random() * Math.PI * 2;
    g.dying = 0;
    g.active = true;
  }

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1); // real speed down to 10 fps on weak devices
    const s = st.current;
    const t = state.clock.elapsedTime;

    if (round.running) {
      const progress = Math.min(1, round.elapsed / round.duration);
      const rush = round.elapsed < s.rushUntil;
      if (!rush && useGame.getState().rushActive) useGame.getState().setRush(false);
      fx.speed = rush ? 60 : 18 + progress * 22;
      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        spawn(progress, rush);
        if (Math.random() < 0.18 + progress * 0.2) spawn(progress, rush);
        s.spawnIn = (0.62 - progress * 0.3) * (rush ? 0.45 : 1) * (0.7 + Math.random() * 0.6);
      }
    }

    // Flickering fuse + pulsing warning ring, shared by every bomb.
    assets.bomb.spark.rotation = t * 8;
    assets.bomb.halo.opacity = 0.4 + Math.sin(t * 9) * 0.2;

    for (let i = 0; i < POOL; i++) {
      const g = gems.current[i];
      const grp = groups.current[i];
      if (!grp) continue;
      if (!g.active) {
        grp.visible = false;
        continue;
      }
      if (g.dying > 0) {
        g.dying += dt;
        const k = g.dying / 0.22;
        if (k >= 1) {
          g.active = false;
          grp.visible = false;
          continue;
        }
        grp.scale.setScalar(g.scale * (1 + k * 0.9) * (1 - k * k));
        grp.rotation.y += dt * 18;
      } else {
        const u = (g.pos.z - SPAWN_Z) / (PASS_Z - SPAWN_Z);
        g.pos.z += g.speed * (2.1 - 1.55 * u) * dt;
        g.wobble += dt * 2;
        grp.scale.setScalar(g.scale);
        if (g.type === "bomb") {
          // Bombs stay upright (fuse and skull always visible) and just sway.
          grp.rotation.set(0, 0, Math.sin(g.wobble * 2) * 0.25);
        } else {
          grp.rotation.x += g.spin.x * dt;
          grp.rotation.y += g.spin.y * dt;
          grp.rotation.z += g.spin.z * dt;
        }
        if (g.pos.z > PASS_Z) {
          g.active = false;
          grp.visible = false;
          if (round.running && PRECIOUS.includes(g.type) && s.combo > 0) {
            s.combo = 0;
            useGame.getState().breakCombo();
            sfx.miss();
          }
          continue;
        }
      }
      grp.visible = true;
      grp.position.set(g.pos.x + Math.sin(g.wobble) * 0.25, g.pos.y + Math.cos(g.wobble * 0.8) * 0.2, g.pos.z);
      const kids = grp.children;
      for (let k = 0; k < kids.length; k++) kids[k].visible = GEM_ORDER[k] === g.type;
    }
  });

  return (
    <>
      {Array.from({ length: POOL }, (_, i) => (
        <group
          key={i}
          visible={false}
          ref={(g) => {
            groups.current[i] = g;
          }}
        >
          {GEM_ORDER.map((t) => (
            <GemModel key={t} type={t} visible={false} />
          ))}
        </group>
      ))}
    </>
  );
}
