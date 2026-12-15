"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { GAME } from "@/lib/config";
import { GEMS, GEM_ORDER, PRECIOUS, pickGemType, type GemType } from "@/lib/gems";
import { multiplierFor, useGame } from "@/lib/store";
import { fx } from "@/lib/fx";
import { sfx } from "@/lib/audio";
import { getGemAssets } from "./gemAssets";

const POOL = 32;
const SPAWN_Z = -60;
const PASS_Z = 6.5;
const RUSH_SEC = 6;
const ONYX_PENALTY = 3;

type Gem = {
  active: boolean;
  dying: number; // >0 while playing the collect animation
  type: GemType;
  pos: THREE.Vector3;
  speed: number;
  spin: THREE.Vector3;
  wobble: number;
  scale: number;
};

const tmp = new THREE.Vector3();

export function GameField() {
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
  const state = useRef({ running: false, time: 0, spawnIn: 0, rushUntil: 0, elapsed: 0, combo: 0, lastSec: -1 });

  // Start / stop with the phase.
  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        if (s.phase === prev.phase) return;
        const st = state.current;
        if (s.phase === "playing") {
          Object.assign(st, { running: true, time: GAME.durationSec, spawnIn: 0.2, rushUntil: 0, elapsed: 0, combo: 0, lastSec: -1 });
          gems.current.forEach((g) => (g.active = false));
        } else if (prev.phase === "playing") {
          st.running = false;
        }
        if (s.phase !== "playing" && s.phase !== "countdown") {
          gems.current.forEach((g) => (g.active = false));
          fx.speed = 6;
        }
      }),
    [],
  );

  // Touch picking in screen space – far more forgiving than mesh raycasts for fast-moving targets.
  useEffect(() => {
    const el = gl.domElement;
    const onDown = (e: PointerEvent) => {
      const st = state.current;
      if (!st.running) return;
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
        const reach = Math.max(radiusPx * 1.35, 46);
        const d = Math.hypot(sx - px, sy - py);
        if (d > reach) continue;
        // Prefer the target closest to the finger, then the one nearest the camera.
        const score = d / reach - g.pos.z * 0.002;
        if (score < bestScore) {
          bestScore = score;
          best = g;
        }
      }
      if (!best) {
        // Empty taps break the combo, so careful aim beats frantic tapping.
        if (st.combo > 0) {
          st.combo = 0;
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
    const st = state.current;
    const store = useGame.getState();
    g.dying = 0.0001;
    const def = GEMS[g.type];

    if (g.type === "onyx") {
      st.combo = 0;
      st.time = Math.max(0, st.time - ONYX_PENALTY);
      store.hitOnyx();
      store.popup({ x, y, text: `−${ONYX_PENALTY}s`, color: "#ff4d6d", big: true });
      fx.shake = 1;
      fx.bursts.push({ pos: g.pos.clone(), color: "#ff1a3c", count: 60, power: 9 });
      sfx.onyx();
      return;
    }

    st.combo += 1;
    const rush = st.elapsed < st.rushUntil;
    const mult = multiplierFor(st.combo) * (rush ? 2 : 1);
    const pts = def.points * mult;
    store.addPoints(pts, st.combo);
    store.popup({ x, y, text: `+${pts}`, color: def.color, big: g.type === "star" || mult >= 4 });
    fx.bursts.push({ pos: g.pos.clone(), color: def.color, count: 60, power: g.type === "star" ? 14 : 8 });

    if (g.type === "star") {
      st.rushUntil = st.elapsed + RUSH_SEC;
      store.setRush(true);
      sfx.star();
    } else {
      sfx.collect(st.combo);
    }
  }

  function spawn(progress: number, rush: boolean) {
    const g = gems.current.find((x) => !x.active);
    if (!g) return;
    const cam = camera as THREE.PerspectiveCamera;
    const d = cam.position.z + 1; // plane just in front of the camera's focus
    const halfH = Math.tan((cam.fov * Math.PI) / 360) * d;
    const halfW = halfH * (size.width / size.height);
    g.type = pickGemType(progress, rush);
    g.scale = GEMS[g.type].scale * (size.width < size.height ? 1.1 : 1);
    // Keep clear of the HUD across the top.
    g.pos.set((Math.random() * 2 - 1) * halfW * 0.85, -halfH * 0.78 + Math.random() * halfH * 1.38, SPAWN_Z);
    g.speed = (13 + progress * 11) * (0.85 + Math.random() * 0.3) * (rush ? 1.2 : 1);
    g.spin.set(Math.random() * 2 - 1, 0.8 + Math.random() * 1.6, Math.random() * 2 - 1);
    g.wobble = Math.random() * Math.PI * 2;
    g.dying = 0;
    g.active = true;
  }

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const st = state.current;

    if (st.running) {
      st.elapsed += dt;
      st.time -= dt;
      const progress = Math.min(1, st.elapsed / GAME.durationSec);
      const rush = st.elapsed < st.rushUntil;
      if (!rush && useGame.getState().rushActive) useGame.getState().setRush(false);
      fx.speed = rush ? 60 : 18 + progress * 22;

      st.spawnIn -= dt;
      if (st.spawnIn <= 0) {
        spawn(progress, rush);
        if (Math.random() < 0.18 + progress * 0.2) spawn(progress, rush); // occasional pairs
        st.spawnIn = (0.62 - progress * 0.3) * (rush ? 0.45 : 1) * (0.7 + Math.random() * 0.6);
      }

      const sec = Math.max(0, Math.ceil(st.time));
      if (sec !== st.lastSec) {
        st.lastSec = sec;
        useGame.getState().setTime(sec);
        if (sec <= 5 && sec > 0) sfx.tick();
      }
      if (st.time <= 0) {
        st.running = false;
        sfx.end();
        useGame.getState().setRush(false);
        useGame.getState().setPhase("results");
      }
    }

    // Animate gems (also lets in-flight gems finish when the round ends).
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
        // Rush in from the distance, then slow down in the "catch zone" so there's time to tap.
        const u = (g.pos.z - SPAWN_Z) / (PASS_Z - SPAWN_Z);
        g.pos.z += g.speed * (2.1 - 1.55 * u) * dt;
        g.wobble += dt * 2;
        grp.scale.setScalar(g.scale);
        grp.rotation.x += g.spin.x * dt;
        grp.rotation.y += g.spin.y * dt;
        grp.rotation.z += g.spin.z * dt;
        if (g.pos.z > PASS_Z) {
          g.active = false;
          grp.visible = false;
          if (st.running && PRECIOUS.includes(g.type) && st.combo > 0) {
            st.combo = 0;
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
      if (g.type === "onyx") {
        (assets.onyx.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.5 + Math.sin(st.elapsed * 10) * 0.35;
      }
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
            <mesh key={t} geometry={assets[t].geometry} material={assets[t].material} visible={false} />
          ))}
        </group>
      ))}
    </>
  );
}
