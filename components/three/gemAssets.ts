import * as THREE from "three";
import type { GemType } from "@/lib/gems";

export type GemAssets = Record<GemType, { geometry: THREE.BufferGeometry; material: THREE.Material }> & {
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

  const onyxGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const onyx = {
    geometry: onyxGeo,
    material: new THREE.MeshPhysicalMaterial({
      color: "#0d070c",
      metalness: 0.85,
      roughness: 0.25,
      envMapIntensity: 1.2,
      emissive: new THREE.Color("#ff0030"),
      emissiveIntensity: 0.7,
      ...facet,
    }),
  };

  cache = {
    diamond,
    sapphire,
    ruby,
    emerald,
    pearl,
    star,
    onyx,
    hitRadius: { diamond: 1, sapphire: 1, ruby: 0.95, emerald: 0.95, pearl: 0.8, star: 1.1, onyx: 0.9 },
  };
  return cache;
}
