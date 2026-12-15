"use client";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { GEMS, MATCH_TYPES, type GemType } from "@/lib/gems";
import { multiplierFor, useGame } from "@/lib/store";
import { addTime, round } from "@/lib/round";
import { fx } from "@/lib/fx";
import { sfx } from "@/lib/audio";
import { GemModel } from "./GemModel";

/**
 * Jewel Match: swap neighbouring gems (swipe, or tap two) to line up 3+ of a kind.
 * Cascades multiply points; matching 4 adds +2s, 5 or more adds +3s.
 */

const COLS = 7;
const ROWS = 7;
const PTS_PER_GEM = 25;
/** A match streak only survives if the next match comes within this many seconds. */
const STREAK_WINDOW = 4;

type Tile = { type: GemType; r: number; c: number; x: number; y: number; clearT: number; spin: number };
type Mode = "idle" | "swap" | "unswap" | "clear" | "fall";

const rand = () => MATCH_TYPES[(Math.random() * MATCH_TYPES.length) | 0];

export function MatchGame() {
  const { camera, gl, size } = useThree();
  const boardRef = useRef<THREE.Group>(null);
  const slotRefs = useRef<(THREE.Group | null)[]>([]);
  const selRef = useRef<THREE.Mesh>(null);

  // Fit the board to the screen, leaving room for the HUD and milestone bar at the top.
  const layout = useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const halfH = Math.tan((cam.fov * Math.PI) / 360) * cam.position.z;
    const halfW = halfH * (size.width / size.height);
    const portrait = size.height > size.width;
    const availH = halfH * 2 * (portrait ? 0.62 : 0.68);
    const availW = halfW * 2 * 0.94;
    const cell = Math.min(availW / COLS, availH / ROWS);
    return { cell, cy: -halfH * (portrait ? 0.1 : 0.14) };
  }, [camera, size]);
  const { cell } = layout;
  const cellX = (c: number) => (c - (COLS - 1) / 2) * cell;
  const cellY = (r: number) => (r - (ROWS - 1) / 2) * cell;

  const tiles = useRef<Tile[]>([]);
  const grid = useRef<(Tile | null)[][]>([]);
  const st = useRef({
    mode: "idle" as Mode,
    pair: null as null | [Tile, Tile],
    clearTimer: 0,
    cascade: 0,
    streak: 0,
    lastMatchAt: -99,
    sel: null as null | { r: number; c: number },
    down: null as null | { r: number; c: number; x: number; y: number; swiped: boolean },
    idle: 0,
    hint: null as null | [Tile, Tile],
  });

  // Build a starting board with no ready-made matches and at least one move.
  if (tiles.current.length === 0) {
    do {
      grid.current = Array.from({ length: ROWS }, () => Array<Tile | null>(COLS).fill(null));
      tiles.current = [];
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          let t: GemType;
          do t = rand();
          while (
            (c >= 2 && grid.current[r][c - 1]!.type === t && grid.current[r][c - 2]!.type === t) ||
            (r >= 2 && grid.current[r - 1][c]!.type === t && grid.current[r - 2][c]!.type === t)
          );
          const tile: Tile = { type: t, r, c, x: cellX(c), y: cellY(r) + 12 + r * 0.6, clearT: 0, spin: Math.random() * 6 };
          grid.current[r][c] = tile;
          tiles.current.push(tile);
        }
    } while (!findMove(grid.current));
  }

  const trayMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4f1749", roughness: 0.95 }), []);
  const cellMatA = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6a2461", roughness: 0.9, transparent: true, opacity: 0.85 }), []);
  const cellMatB = useMemo(() => new THREE.MeshStandardMaterial({ color: "#5b1e54", roughness: 0.9, transparent: true, opacity: 0.85 }), []);
  const frameMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#f2c75c", metalness: 1, roughness: 0.2, emissive: new THREE.Color("#b8801c"), emissiveIntensity: 0.4 }),
    [],
  );
  const selMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe08a").multiplyScalar(1.8), toneMapped: false }), []);

  // ---- input -------------------------------------------------------------
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hit = new THREE.Vector3();
    const toCell = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(plane, hit)) return null;
      const lx = hit.x;
      const ly = hit.y - layout.cy;
      const c = Math.round(lx / cell + (COLS - 1) / 2);
      const r = Math.round(ly / cell + (ROWS - 1) / 2);
      return { r, c, x: lx, y: ly, inside: r >= 0 && r < ROWS && c >= 0 && c < COLS };
    };
    const down = (e: PointerEvent) => {
      const p = toCell(e);
      const s = st.current;
      if (!p || !p.inside) {
        s.sel = null;
        return;
      }
      s.down = { r: p.r, c: p.c, x: p.x, y: p.y, swiped: false };
    };
    const move = (e: PointerEvent) => {
      const s = st.current;
      if (!s.down || s.down.swiped) return;
      const p = toCell(e);
      if (!p) return;
      const dx = p.x - s.down.x;
      const dy = p.y - s.down.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * 0.4) return;
      s.down.swiped = true;
      const dr = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
      const dc = dr === 0 ? Math.sign(dx) : 0;
      trySwap(s.down.r, s.down.c, s.down.r + dr, s.down.c + dc);
    };
    const up = () => {
      const s = st.current;
      const d = s.down;
      s.down = null;
      if (!d || d.swiped) return;
      // Tap-tap swapping for people who don't swipe.
      if (s.sel && Math.abs(s.sel.r - d.r) + Math.abs(s.sel.c - d.c) === 1) {
        trySwap(s.sel.r, s.sel.c, d.r, d.c);
      } else if (s.sel && s.sel.r === d.r && s.sel.c === d.c) {
        s.sel = null;
      } else {
        s.sel = { r: d.r, c: d.c };
        sfx.tap();
      }
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, camera, cell, layout.cy]);

  function trySwap(r1: number, c1: number, r2: number, c2: number) {
    const s = st.current;
    s.sel = null;
    if (!round.running || s.mode !== "idle") return;
    if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return;
    const a = grid.current[r1][c1]!;
    const b = grid.current[r2][c2]!;
    swapCells(a, b);
    s.pair = [a, b];
    s.mode = "swap";
    s.idle = 0;
    s.hint = null;
    sfx.swap();
  }

  function swapCells(a: Tile, b: Tile) {
    const g = grid.current;
    [a.r, b.r] = [b.r, a.r];
    [a.c, b.c] = [b.c, a.c];
    g[a.r][a.c] = a;
    g[b.r][b.c] = b;
  }

  function startClear(runs: Tile[][]) {
    const s = st.current;
    const store = useGame.getState();
    const cleared = new Set<Tile>();
    let bonusSec = 0;
    for (const run of runs) {
      run.forEach((t) => cleared.add(t));
      if (run.length >= 5) bonusSec = Math.max(bonusSec, 2);
      else if (run.length === 4) bonusSec = Math.max(bonusSec, 1);
    }
    s.cascade += 1;
    if (s.cascade === 1) {
      // Slow play breaks the streak, so the multiplier rewards speed as well as skill.
      if (round.elapsed - s.lastMatchAt > STREAK_WINDOW && s.streak > 0) {
        s.streak = 0;
        store.breakCombo();
      }
      s.streak += 1;
      s.lastMatchAt = round.elapsed;
    }
    const mult = multiplierFor(s.streak, 3);
    const pts = cleared.size * PTS_PER_GEM * Math.min(3, s.cascade) * mult;
    store.addPoints(pts, s.streak);
    if (bonusSec) addTime(bonusSec);

    // Popup at the centre of the cleared group.
    let cx = 0;
    let cy = 0;
    cleared.forEach((t) => {
      cx += t.x;
      cy += t.y;
      t.clearT = 0.0001;
      fx.bursts.push({ pos: new THREE.Vector3(t.x, t.y + layout.cy, 0.6), color: GEMS[t.type].color, count: 60, power: 5 });
    });
    const p = new THREE.Vector3(cx / cleared.size, cy / cleared.size + layout.cy, 0.5).project(camera);
    const rect = gl.domElement.getBoundingClientRect();
    const label = `${s.cascade > 1 ? `CHAIN ×${s.cascade}  ` : ""}+${pts}${bonusSec ? `  +${bonusSec}s` : ""}`;
    store.popup({ x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height, text: label, color: "#ffe9a8", big: s.cascade > 1 || bonusSec > 0 });
    if (s.cascade > 1 || bonusSec) sfx.star();
    else sfx.collect(s.streak);
    s.mode = "clear";
    s.clearTimer = 0.24;
  }

  function collapse() {
    const g = grid.current;
    for (let c = 0; c < COLS; c++) {
      const keep: Tile[] = [];
      const gone: Tile[] = [];
      for (let r = 0; r < ROWS; r++) {
        const t = g[r][c]!;
        (t.clearT > 0 ? gone : keep).push(t);
      }
      keep.forEach((t, i) => {
        t.r = i;
        g[i][c] = t;
      });
      // Recycle cleared tiles as fresh gems dropping in from above the board.
      gone.forEach((t, i) => {
        const r = keep.length + i;
        t.r = r;
        t.c = c;
        t.type = rand();
        t.clearT = 0;
        t.x = cellX(c);
        t.y = cellY(ROWS) + i * cell * 1.1 + cell;
        g[r][c] = t;
      });
    }
  }

  function settled() {
    for (const t of tiles.current) {
      if (Math.abs(t.x - cellX(t.c)) > 0.001 || Math.abs(t.y - cellY(t.r)) > 0.001) return false;
    }
    return true;
  }

  function shuffle() {
    const g = grid.current;
    do {
      const types = tiles.current.map((t) => t.type).sort(() => Math.random() - 0.5);
      tiles.current.forEach((t, i) => (t.type = types[i]));
    } while (findRuns(g).length || !findMove(g));
    useGame.getState().popup({ x: window.innerWidth / 2, y: window.innerHeight / 2, text: "Shuffle!", color: "#ffffff", big: true });
  }

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1); // real speed down to 10 fps on weak devices
    const s = st.current;
    const t = state.clock.elapsedTime;
    if (boardRef.current) boardRef.current.position.y = layout.cy;

    // Move tiles toward their cells.
    const speed = cell * 14;
    for (const tile of tiles.current) {
      const tx = cellX(tile.c);
      const ty = cellY(tile.r);
      const dx = tx - tile.x;
      const dy = ty - tile.y;
      const d = Math.hypot(dx, dy);
      const step = Math.min(d, speed * dt * (s.mode === "fall" ? 1.2 : 1));
      if (d > 0) {
        tile.x += (dx / d) * step;
        tile.y += (dy / d) * step;
      }
      if (tile.clearT > 0) tile.clearT += dt;
    }

    // State machine.
    if (s.mode === "swap" && settled()) {
      const runs = findRuns(grid.current);
      if (runs.length) {
        s.cascade = 0;
        startClear(runs);
      } else {
        swapCells(s.pair![0], s.pair![1]);
        s.mode = "unswap";
        if (s.streak > 0) useGame.getState().breakCombo();
        s.streak = 0;
        sfx.miss();
      }
    } else if (s.mode === "unswap" && settled()) {
      s.mode = "idle";
    } else if (s.mode === "clear") {
      s.clearTimer -= dt;
      if (s.clearTimer <= 0) {
        collapse();
        s.mode = "fall";
      }
    } else if (s.mode === "fall" && settled()) {
      const runs = findRuns(grid.current);
      if (runs.length) startClear(runs);
      else {
        if (!findMove(grid.current)) shuffle();
        s.mode = "idle";
      }
    } else if (s.mode === "idle" && round.running) {
      s.idle += dt;
      if (s.idle > 5 && !s.hint) {
        const m = findMove(grid.current);
        if (m) s.hint = [grid.current[m[0]][m[1]]!, grid.current[m[2]][m[3]]!];
      }
    }

    // Render.
    const base = cell * 0.4;
    tiles.current.forEach((tile, i) => {
      const g = slotRefs.current[i];
      if (!g) return;
      g.position.set(tile.x, tile.y, 0.3);
      let sc = base * (tile.type === "pearl" ? 1.15 : tile.type === "star" ? 0.9 : 1);
      if (tile.clearT > 0) sc *= Math.max(0, 1 + tile.clearT * 3 - tile.clearT * tile.clearT * 40);
      if (s.hint && (s.hint[0] === tile || s.hint[1] === tile)) sc *= 1 + Math.abs(Math.sin(t * 5)) * 0.18;
      g.scale.setScalar(sc);
      g.rotation.set(0.25, t * 0.8 + tile.spin, 0);
      // Hide tiles above the board until they fall in.
      g.visible = tile.y < cellY(ROWS - 1) + cell * 0.6;
      const kids = g.children;
      for (let k = 0; k < kids.length; k++) kids[k].visible = MATCH_TYPES[k] === tile.type;
    });

    if (selRef.current) {
      const sel = s.sel;
      selRef.current.visible = !!sel;
      if (sel) {
        selRef.current.position.set(cellX(sel.c), cellY(sel.r), 0.05);
        selRef.current.scale.setScalar(1 + Math.sin(t * 8) * 0.04);
      }
    }
  });

  const w = COLS * cell;
  const h = ROWS * cell;
  return (
    <group ref={boardRef} position={[0, layout.cy, 0]}>
      <mesh position={[0, 0, -0.25]} material={trayMat}>
        <boxGeometry args={[w + cell * 0.5, h + cell * 0.5, 0.3]} />
      </mesh>
      {[
        [0, h / 2 + cell * 0.25, w + cell * 0.6, cell * 0.08],
        [0, -h / 2 - cell * 0.25, w + cell * 0.6, cell * 0.08],
        [w / 2 + cell * 0.25, 0, cell * 0.08, h + cell * 0.6],
        [-w / 2 - cell * 0.25, 0, cell * 0.08, h + cell * 0.6],
      ].map(([x, y, bw, bh], i) => (
        <mesh key={i} position={[x, y, -0.05]} material={frameMat}>
          <boxGeometry args={[bw, bh, 0.12]} />
        </mesh>
      ))}
      {Array.from({ length: ROWS * COLS }, (_, i) => {
        const r = Math.floor(i / COLS);
        const c = i % COLS;
        return (
          <mesh key={i} position={[cellX(c), cellY(r), -0.08]} material={(r + c) % 2 ? cellMatA : cellMatB}>
            <planeGeometry args={[cell * 0.94, cell * 0.94]} />
          </mesh>
        );
      })}
      <mesh ref={selRef} material={selMat} rotation-z={Math.PI / 4} visible={false}>
        <torusGeometry args={[cell * 0.66, cell * 0.035, 4, 4]} />
      </mesh>
      {tiles.current.map((_, i) => (
        <group
          key={i}
          ref={(g) => {
            slotRefs.current[i] = g;
          }}
        >
          {MATCH_TYPES.map((t) => (
            <GemModel key={t} type={t} visible={false} />
          ))}
        </group>
      ))}
    </group>
  );
}

// ---- board logic ---------------------------------------------------------

function findRuns(g: (Tile | null)[][]): Tile[][] {
  const runs: Tile[][] = [];
  for (let r = 0; r < ROWS; r++) {
    let run: Tile[] = [g[r][0]!];
    for (let c = 1; c <= COLS; c++) {
      const t = c < COLS ? g[r][c]! : null;
      if (t && t.type === run[0].type) run.push(t);
      else {
        if (run.length >= 3) runs.push(run);
        if (t) run = [t];
      }
    }
  }
  for (let c = 0; c < COLS; c++) {
    let run: Tile[] = [g[0][c]!];
    for (let r = 1; r <= ROWS; r++) {
      const t = r < ROWS ? g[r][c]! : null;
      if (t && t.type === run[0].type) run.push(t);
      else {
        if (run.length >= 3) runs.push(run);
        if (t) run = [t];
      }
    }
  }
  return runs;
}

/** Returns one swap [r1, c1, r2, c2] that makes a match, or null. */
function findMove(g: (Tile | null)[][]): [number, number, number, number] | null {
  const type = (r: number, c: number) => g[r]?.[c]?.type;
  const lineAt = (r: number, c: number, t: GemType | undefined) => {
    let h = 1;
    for (let k = c - 1; k >= 0 && type(r, k) === t; k--) h++;
    for (let k = c + 1; k < COLS && type(r, k) === t; k++) h++;
    let v = 1;
    for (let k = r - 1; k >= 0 && type(k, c) === t; k--) v++;
    for (let k = r + 1; k < ROWS && type(k, c) === t; k++) v++;
    return h >= 3 || v >= 3;
  };
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ]) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (r2 >= ROWS || c2 >= COLS) continue;
        const a = g[r][c]!;
        const b = g[r2][c2]!;
        if (a.type === b.type) continue;
        // Temporarily swap types and test both cells.
        [a.type, b.type] = [b.type, a.type];
        const ok = lineAt(r, c, a.type) || lineAt(r2, c2, b.type);
        [a.type, b.type] = [b.type, a.type];
        if (ok) return [r, c, r2, c2];
      }
  return null;
}
