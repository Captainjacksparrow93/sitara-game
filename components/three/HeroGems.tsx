"use client";
import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import type { Phase } from "@/lib/store";
import type { GemType } from "@/lib/gems";
import { getGemAssets } from "./gemAssets";
import { GemModel } from "./GemModel";

const ORBIT: GemType[] = ["diamond", "ruby", "pearl", "star", "emerald", "sapphire"];
const ORBIT_R = 3.0; // local units
const HALF_EXTENT = 3.4; // ring + orbit + gem, half-width in local units
const HEIGHT = 4.6; // ring incl. stone, in local units

/**
 * Where the showpiece sits on the start screen. It must stay inside the empty "stage" area that the
 * attract layout (globals.css → .attract) leaves for it, so it never sits behind text.
 *   landscape: centre column (0.9fr of 2.9fr ≈ 31% of the width)
 *   portrait:  band from 17% to 46% of the height
 */
function attractLayout(cam: THREE.PerspectiveCamera, aspect: number) {
  const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.position.z;
  const halfW = halfH * aspect;
  if (aspect >= 1) {
    const colHalf = halfW * 0.29;
    const k = Math.min(colHalf / HALF_EXTENT, (halfH * 2 * 0.62) / HEIGHT);
    return { y: halfH * 0.06, k };
  }
  const bandH = halfH * 2 * 0.29;
  const k = Math.min((halfW * 0.92) / HALF_EXTENT, (bandH * 0.92) / HEIGHT);
  const centreFromTop = 0.315;
  return { y: halfH * (1 - 2 * centreFromTop), k };
}

/** Showpiece: a gold solitaire ring with a halo of orbiting gems. */
export function HeroGems({ phase }: { phase: Phase }) {
  const a = getGemAssets();
  const root = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const orbit = useRef<THREE.Group>(null);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (ring.current) {
      ring.current.rotation.y += dt * 0.7;
      ring.current.rotation.x = 0.25 + Math.sin(t * 0.5) * 0.1;
    }
    if (orbit.current) {
      orbit.current.rotation.y += dt * 0.35;
      orbit.current.children.forEach((c, i) => {
        c.rotation.x += dt * (0.8 + i * 0.1);
        c.rotation.y += dt * 1.1;
      });
    }
    if (root.current) {
      // Attract: in its own stage area. Menus: recede and glow softly behind the cards.
      const aspect = state.size.width / state.size.height;
      const lay = attractLayout(state.camera as THREE.PerspectiveCamera, aspect);
      const target = phase === "attract" ? { y: lay.y, z: 0, s: lay.k } : { y: 0, z: -16, s: 0.9 };
      const k = Math.min(1, dt * 2.5);
      root.current.position.y += (target.y - root.current.position.y) * k;
      root.current.position.z += (target.z - root.current.position.z) * k;
      const s = root.current.scale.x + (target.s - root.current.scale.x) * k;
      root.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={root}>
      {/* The stone sticks up above the band, so shift down to centre the whole piece. */}
      <group position-y={-0.5}>
        <Float speed={1.4} rotationIntensity={0.2} floatIntensity={0.4}>
          <group ref={ring} scale={2.3}>
            <mesh geometry={a.ring.band.geometry} material={a.ring.band.material} />
            <mesh geometry={a.ring.stone.geometry} material={a.ring.stone.material} />
          </group>
        </Float>
      </group>
      <group ref={orbit} rotation-x={0.3}>
        {ORBIT.map((t, i) => {
          const ang = (i / ORBIT.length) * Math.PI * 2;
          return (
            <GemModel key={t} type={t} position={[Math.cos(ang) * ORBIT_R, Math.sin(ang * 2) * 0.3, Math.sin(ang) * ORBIT_R]} scale={0.5} />
          );
        })}
      </group>
    </group>
  );
}
