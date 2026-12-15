"use client";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { multiplierFor, useGame } from "@/lib/store";
import { round } from "@/lib/round";
import { fx } from "@/lib/fx";
import { sfx } from "@/lib/audio";
import { getGemAssets } from "./gemAssets";

/**
 * Royal Ring Toss: swipe up to flick a gold ring onto velvet jewellery stands.
 * Farther stands score more; a centred landing is a "Perfect". Stands start drifting as time runs down.
 */

const TABLE_Y = -2.2;
const LAUNCH = new THREE.Vector3(0, -1.4, 5.2);
const FLIGHT_SEC = 0.75;
const CATCH_RADIUS = 0.62;

type Peg = { base: THREE.Vector3; x: number; z: number; points: number; golden: boolean; phase: number; amp: number; speed: number; stack: number };
type Ring = { active: boolean; t: number; from: THREE.Vector3; to: THREE.Vector3; peg: Peg | null; landed: number; dir: number; fail: boolean };

const PEG_LAYOUT: { x: number; z: number; points: number }[] = [
  { x: -2.6, z: -2, points: 150 },
  { x: 2.6, z: -2, points: 150 },
  { x: 0, z: -5, points: 250 },
  { x: -3.6, z: -8, points: 250 },
  { x: 3.6, z: -8, points: 250 },
  { x: 0, z: -12, points: 400 },
];

export function TossGame() {
  const a = getGemAssets();
  const { gl, size } = useThree();
  const pegGroups = useRef<(THREE.Group | null)[]>([]);
  const ringRefs = useRef<(THREE.Group | null)[]>([]);
  const ghost = useRef<THREE.Group>(null);
  const portrait = size.height > size.width;
  const spread = portrait ? 0.55 : 1;

  const pegs = useRef<Peg[]>(
    PEG_LAYOUT.map((p, i) => ({
      base: new THREE.Vector3(p.x * spread, TABLE_Y, p.z),
      x: p.x * spread,
      z: p.z,
      points: p.points,
      golden: false,
      phase: i * 1.3,
      amp: 0,
      speed: 0.6 + i * 0.12,
      stack: 0,
    })),
  );
  const rings = useRef<Ring[]>(
    Array.from({ length: 14 }, () => ({
      active: false, t: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), peg: null, landed: 0, dir: 1, fail: false,
    })),
  );
  const st = useRef({ streak: 0, cooldown: 0, goldenIn: 6, start: null as null | { x: number; y: number; t: number }, hint: 0 });

  const velvet = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#7a2a6e", roughness: 0.92, metalness: 0, envMapIntensity: 0.6 }),
    [],
  );
  const velvetGold = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#c58b2a", roughness: 0.5, metalness: 0.6, emissive: new THREE.Color("#ffb300"), emissiveIntensity: 0.5 }),
    [],
  );
  const tableMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#4a1745", roughness: 0.95, metalness: 0 }),
    [],
  );
  const pegGeo = useMemo(() => new THREE.CylinderGeometry(0.16, 0.2, 1.7, 20).translate(0, 0.85, 0), []);
  const baseGeo = useMemo(() => new THREE.CylinderGeometry(0.7, 0.8, 0.22, 32).translate(0, 0.11, 0), []);
  const knobGeo = useMemo(() => new THREE.SphereGeometry(0.22, 20, 14).translate(0, 1.75, 0), []);
  const trimGeo = useMemo(() => new THREE.TorusGeometry(0.75, 0.03, 8, 40).rotateX(Math.PI / 2).translate(0, 0.22, 0), []);
  const goldTrim = a.ring.band.material;

  // Swipe input.
  useEffect(() => {
    const el = gl.domElement;
    const down = (e: PointerEvent) => {
      st.current.start = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const up = (e: PointerEvent) => {
      const s = st.current;
      const start = s.start;
      s.start = null;
      if (!start || !round.running || s.cooldown > 0) return;
      const dx = e.clientX - start.x;
      const dy = start.y - e.clientY; // up is positive
      const dtMs = Math.max(60, performance.now() - start.t);
      const h = el.clientHeight;
      if (dy < h * 0.05) return; // not an upward swipe
      // Power from swipe length and speed together, so both styles of flick work.
      const lenN = Math.min(1, dy / (h * 0.55));
      const speedN = Math.min(1, dy / dtMs / 2.4);
      const power = Math.min(1, lenN * 0.6 + speedN * 0.55);
      const dist = 1.5 + power * 15; // metres "down the table"
      const angle = Math.atan2(dx, dy);
      throwRing(Math.tan(angle) * (dist + 3) * 0.8, LAUNCH.z - dist - 2);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);

  function throwRing(x: number, z: number) {
    const r = rings.current.find((q) => !q.active);
    if (!r) return;
    const s = st.current;
    s.cooldown = 0.28;
    s.hint = -1;
    r.active = true;
    r.t = 0;
    r.landed = 0;
    r.fail = false;
    r.peg = null;
    // Gentle aim assist: throws that are close get pulled toward the nearest stand.
    let near: Peg | null = null;
    let nd = Infinity;
    for (const p of pegs.current) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < nd) {
        nd = d;
        near = p;
      }
    }
    if (near && nd < 1.4) {
      x += (near.x - x) * 0.55;
      z += (near.z - z) * 0.55;
    }
    r.from.copy(LAUNCH);
    r.to.set(x, TABLE_Y + 1.75, z);
    r.dir = Math.random() < 0.5 ? -1 : 1;
    sfx.whoosh();
  }

  function screenPos(v: THREE.Vector3, camera: THREE.Camera) {
    const p = v.clone().project(camera);
    const rect = gl.domElement.getBoundingClientRect();
    return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height };
  }

  function resolve(r: Ring, camera: THREE.Camera) {
    const s = st.current;
    const store = useGame.getState();
    let best: Peg | null = null;
    let bestD = Infinity;
    for (const p of pegs.current) {
      const d = Math.hypot(r.to.x - p.x, r.to.z - p.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && bestD < CATCH_RADIUS) {
      r.peg = best;
      best.stack = Math.min(best.stack + 1, 6);
      s.streak += 1;
      const perfect = bestD < 0.22;
      const mult = multiplierFor(s.streak, 3) * (best.golden ? 2 : 1);
      const pts = Math.round(best.points * (perfect ? 1.5 : 1)) * mult;
      store.addPoints(pts, s.streak);
      const sp = screenPos(new THREE.Vector3(best.x, TABLE_Y + 2.2, best.z), camera);
      store.popup({ x: sp.x, y: sp.y, text: `${perfect ? "PERFECT! " : ""}+${pts}`, color: best.golden ? "#ffd25e" : "#ffffff", big: perfect || best.golden });
      fx.bursts.push({ pos: new THREE.Vector3(best.x, TABLE_Y + 1.8, best.z), color: best.golden ? "#ffd25e" : "#f3cf7a", count: 60, power: perfect ? 10 : 7 });
      if (best.golden) {
        best.golden = false;
        sfx.star();
      } else sfx.collect(s.streak);
    } else {
      r.fail = true;
      if (s.streak > 0) store.breakCombo();
      s.streak = 0;
      sfx.thud();
    }
  }

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1); // real speed down to 10 fps on weak devices
    const s = st.current;
    const t = state.clock.elapsedTime;
    s.cooldown = Math.max(0, s.cooldown - dt);
    const progress = round.running ? Math.min(1, round.elapsed / round.duration) : 0;

    // Pegs: start drifting after a third of the round; a random stand turns golden now and then.
    if (round.running) {
      s.goldenIn -= dt;
      if (s.goldenIn <= 0) {
        pegs.current.forEach((p) => (p.golden = false));
        pegs.current[(Math.random() * pegs.current.length) | 0].golden = true;
        s.goldenIn = 7 + Math.random() * 4;
      }
    }
    pegs.current.forEach((p, i) => {
      p.amp += ((progress > 0.33 ? (progress - 0.33) * 2.4 : 0) - p.amp) * Math.min(1, dt);
      p.x = p.base.x + Math.sin(t * p.speed + p.phase) * p.amp * (portrait ? 0.6 : 1);
      const g = pegGroups.current[i];
      if (!g) return;
      g.position.set(p.x, TABLE_Y, p.z);
      const pole = g.children[1] as THREE.Mesh;
      const knob = g.children[2] as THREE.Mesh;
      pole.material = p.golden ? velvetGold : velvet;
      knob.material = p.golden ? velvetGold : velvet;
      g.scale.setScalar(p.golden ? 1 + Math.sin(t * 6) * 0.04 : 1);
    });

    // Rings in flight / landed.
    for (let i = 0; i < rings.current.length; i++) {
      const r = rings.current[i];
      const g = ringRefs.current[i];
      if (!g) continue;
      if (!r.active) {
        g.visible = false;
        continue;
      }
      g.visible = true;
      if (r.landed === 0) {
        r.t += dt / FLIGHT_SEC;
        const k = Math.min(1, r.t);
        const apex = 2.2 + Math.abs(r.to.z - r.from.z) * 0.12;
        g.position.lerpVectors(r.from, r.to, k);
        g.position.y += Math.sin(k * Math.PI) * apex;
        g.rotation.set(Math.PI / 2 - k * 0.2, k * Math.PI * 4 * r.dir, 0);
        g.scale.setScalar(1);
        if (k >= 1) {
          resolve(r, state.camera);
          r.landed = 0.0001;
        }
      } else {
        r.landed += dt;
        if (r.peg) {
          // Slide down the stand and settle on the stack.
          const targetY = TABLE_Y + 0.35 + (r.peg.stack - 1) * 0.12;
          g.position.x = r.peg.x;
          g.position.z = r.peg.z;
          g.position.y += (targetY - g.position.y) * Math.min(1, dt * 10);
          g.rotation.set(Math.PI / 2, g.rotation.y + dt * 2, 0);
          if (r.landed > 1.6) r.active = false;
        } else {
          // Missed: bounce on the table and fade out.
          g.position.y = Math.max(TABLE_Y + 0.12, g.position.y - dt * 9);
          g.rotation.x += dt * 6;
          g.scale.setScalar(Math.max(0, 1 - r.landed));
          if (r.landed > 1) r.active = false;
        }
      }
    }

    // Ready ring + pulsing hint until the first throw.
    if (ghost.current) {
      ghost.current.visible = round.running && s.cooldown <= 0.05;
      ghost.current.rotation.set(Math.PI / 2.4, t * 1.5, 0);
      ghost.current.position.set(LAUNCH.x, LAUNCH.y + (s.hint >= 0 ? Math.abs(Math.sin(t * 3)) * 0.4 : 0), LAUNCH.z);
    }
  });

  const band = a.ring.band;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, TABLE_Y, -6]} material={tableMat}>
        <planeGeometry args={[40, 30]} />
      </mesh>
      {pegs.current.map((p, i) => (
        <group
          key={i}
          ref={(g) => {
            pegGroups.current[i] = g;
          }}
        >
          <mesh geometry={baseGeo} material={velvet} />
          <mesh geometry={pegGeo} material={velvet} />
          <mesh geometry={knobGeo} material={velvet} />
          <mesh geometry={trimGeo} material={goldTrim} />
        </group>
      ))}
      {rings.current.map((_, i) => (
        <group
          key={i}
          visible={false}
          ref={(g) => {
            ringRefs.current[i] = g;
          }}
        >
          <mesh geometry={band.geometry} material={band.material} />
        </group>
      ))}
      <group ref={ghost} scale={0.9}>
        <mesh geometry={band.geometry} material={band.material} />
      </group>
    </group>
  );
}
