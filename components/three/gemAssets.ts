import * as THREE from "three";
import type { GemType } from "@/lib/gems";
import { dotTexture, skullTexture } from "./textures";

type Part = { geometry: THREE.BufferGeometry; material: THREE.Material };
type SimpleGem = Exclude<GemType, "ring" | "bomb">;

export type GemAssets = Record<SimpleGem, Part> & {
  ring: { band: Part; stone: Part };
  bomb: { body: Part; cap: Part; fuse: Part; spark: THREE.SpriteMaterial; halo: THREE.SpriteMaterial; skull: THREE.SpriteMaterial; warn: Part };
  hitRadius: Record<GemType, number>;
};

let cache: GemAssets | null = null;

function lathe(profile: [number, number][], segments: number) {
  const g = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );
  g.center();
  return g;
}

/** Round brilliant: culet → pavilion → girdle → crown → table. */
function brilliant(segments: number) {
  return lathe(
    [
      [0, -0.95],
      [0.55, -0.35],
      [1.0, 0.1],
      [1.0, 0.2],
      [0.82, 0.42],
      [0.55, 0.55],
      [0, 0.55],
    ],
    segments,
  );
}

function starShape() {
  const s = new THREE.Shape();
  const n = 5;
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? 1 : 0.46;
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.12,
    bevelSegments: 1,
  });
  g.center();
  return g;
}

function emeraldCut() {
  // Octagonal step-cut: an 8-sided prism with tapered top and bottom.
  const g = new THREE.CylinderGeometry(0.62, 0.62, 0.5, 8, 1);
  const top = new THREE.CylinderGeometry(0.42, 0.62, 0.22, 8, 1);
  top.translate(0, 0.36, 0);
  const bottom = new THREE.CylinderGeometry(0.62, 0.15, 0.55, 8, 1);
  bottom.translate(0, -0.525, 0);
  const merged = mergeNonIndexed([g, top, bottom]);
  merged.scale(1.15, 1.3, 0.8);
  merged.center();
  return merged;
}

function mergeNonIndexed(geos: THREE.BufferGeometry[]) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = parts.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array as Float32Array, o);
    o += g.attributes.position.count * 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}

export function getGemAssets(): GemAssets {
  if (cache) return cache;

  const facet = { flatShading: true } as const;

  const diamond = {
    geometry: brilliant(12),
    material: new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      metalness: 0.55,
      roughness: 0.02,
      envMapIntensity: 4,
      iridescence: 1,
      iridescenceIOR: 1.8,
      iridescenceThicknessRange: [200, 900],
      clearcoat: 1,
      emissive: new THREE.Color("#cfe6ff"),
      emissiveIntensity: 0.5,
      ...facet,
    }),
  };

  const sapphireGeo = brilliant(8);
  sapphireGeo.scale(0.85, 1.15, 0.85);
  const sapphire = {
    geometry: sapphireGeo,
    material: new THREE.MeshPhysicalMaterial({
      color: "#2b5cff",
      metalness: 0.75,
      roughness: 0.06,
      envMapIntensity: 2.6,
      clearcoat: 1,
      emissive: new THREE.Color("#2448ff"),
      emissiveIntensity: 0.55,
      ...facet,
    }),
  };

  const rubyGeo = new THREE.IcosahedronGeometry(0.85, 0);
  rubyGeo.scale(1, 1.15, 0.85);
  const ruby = {
    geometry: rubyGeo,
    material: new THREE.MeshPhysicalMaterial({
      color: "#e8104f",
      metalness: 0.7,
      roughness: 0.07,
      envMapIntensity: 2.6,
      clearcoat: 1,
      emissive: new THREE.Color("#ff0a4a"),
      emissiveIntensity: 0.5,
      ...facet,
    }),
  };

  const emerald = {
    geometry: emeraldCut(),
    material: new THREE.MeshPhysicalMaterial({
      color: "#0fb86a",
      metalness: 0.7,
      roughness: 0.07,
      envMapIntensity: 2.6,
      clearcoat: 1,
      emissive: new THREE.Color("#00e07a"),
      emissiveIntensity: 0.42,
      ...facet,
    }),
  };

  const pearl = {
    geometry: new THREE.SphereGeometry(0.75, 40, 28),
    material: new THREE.MeshPhysicalMaterial({
      color: "#fff4e6",
      metalness: 0.15,
      roughness: 0.22,
      envMapIntensity: 1.8,
      sheen: 1,
      sheenColor: new THREE.Color("#ffd2ec"),
      sheenRoughness: 0.4,
      iridescence: 0.9,
      iridescenceIOR: 1.5,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      emissive: new THREE.Color("#fff0e0"),
      emissiveIntensity: 0.12,
    }),
  };

  const star = {
    geometry: starShape(),
    material: new THREE.MeshPhysicalMaterial({
      color: "#ffd25e",
      metalness: 1,
      roughness: 0.16,
      envMapIntensity: 2.4,
      clearcoat: 1,
      emissive: new THREE.Color("#ffae00"),
      emissiveIntensity: 1.25,
      ...facet,
    }),
  };

  const gold = new THREE.MeshPhysicalMaterial({
    color: "#f2c75c",
    metalness: 1,
    roughness: 0.14,
    envMapIntensity: 2.6,
    clearcoat: 1,
    emissive: new THREE.Color("#b8801c"),
    emissiveIntensity: 0.35,
  });
  const ringStoneGeo = brilliant(10);
  ringStoneGeo.scale(0.34, 0.34, 0.34);
  ringStoneGeo.translate(0, 0.86, 0);
  const ring = {
    band: { geometry: new THREE.TorusGeometry(0.62, 0.11, 18, 48), material: gold },
    stone: { geometry: ringStoneGeo, material: diamond.material },
  };

  // The bomb is deliberately nothing like a jewel: matte black, a lit fuse, a red warning
  // halo and a skull, so players can spot it instantly.
  const fuseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.78, 0),
    new THREE.Vector3(0.08, 1.0, 0),
    new THREE.Vector3(0.28, 1.12, 0),
    new THREE.Vector3(0.42, 1.08, 0),
  ]);
  const bomb = {
    body: {
      geometry: new THREE.SphereGeometry(0.78, 32, 24),
      material: new THREE.MeshStandardMaterial({ color: "#141016", metalness: 0.2, roughness: 0.55, envMapIntensity: 0.6 }),
    },
    cap: {
      geometry: new THREE.CylinderGeometry(0.2, 0.24, 0.2, 16).translate(0, 0.78, 0),
      material: new THREE.MeshStandardMaterial({ color: "#5a5560", metalness: 0.8, roughness: 0.35 }),
    },
    fuse: {
      geometry: new THREE.TubeGeometry(fuseCurve, 16, 0.045, 6),
      material: new THREE.MeshStandardMaterial({ color: "#c8a27a", roughness: 0.9 }),
    },
    warn: {
      geometry: new THREE.TorusGeometry(1.08, 0.05, 8, 48),
      material: new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff2a2a").multiplyScalar(2.2), toneMapped: false }),
    },
    spark: new THREE.SpriteMaterial({ map: dotTexture(), color: new THREE.Color("#ffb347").multiplyScalar(3), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    halo: new THREE.SpriteMaterial({ map: dotTexture(), color: "#ff1e1e", opacity: 0.55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    skull: new THREE.SpriteMaterial({ map: skullTexture(), transparent: true, depthWrite: false }),
  };

  cache = {
    diamond,
    sapphire,
    ruby,
    emerald,
    pearl,
    star,
    ring,
    bomb,
    hitRadius: { diamond: 1, ring: 0.85, sapphire: 1, ruby: 0.95, emerald: 0.95, pearl: 0.8, star: 1.1, bomb: 0.9 },
  };
  applyDetail(cache);
  return cache;
}

/**
 * Iridescence and clearcoat are extra shader passes per pixel on every gem.
 * Weaker devices get the same gems without them (colour, metal and environment reflections stay).
 */
let richDetail = true;
export function setGemDetail(rich: boolean) {
  richDetail = rich;
  if (cache) applyDetail(cache);
}
function applyDetail(a: GemAssets) {
  const seen = new Set<THREE.Material>();
  const visit = (v: unknown) => {
    if (!v || typeof v !== "object") return;
    if (v instanceof THREE.Material) {
      if (seen.has(v) || !(v instanceof THREE.MeshPhysicalMaterial)) return;
      seen.add(v);
      const m = v as THREE.MeshPhysicalMaterial;
      m.userData.full ??= { iridescence: m.iridescence, clearcoat: m.clearcoat };
      m.iridescence = richDetail ? m.userData.full.iridescence : 0;
      m.clearcoat = richDetail ? m.userData.full.clearcoat : 0;
      return;
    }
    if (v instanceof THREE.BufferGeometry) return;
    Object.values(v).forEach(visit);
  };
  visit(a);
}
