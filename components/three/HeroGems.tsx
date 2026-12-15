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
      // Attract: centre stage. Menus: recede and glow softly behind the cards.
      const target = phase === "attract" ? { y: 0.2, z: 0, s: 1 } : { y: 0, z: -16, s: 0.9 };
      const k = Math.min(1, dt * 2.5);
      root.current.position.y += (target.y - root.current.position.y) * k;
      root.current.position.z += (target.z - root.current.position.z) * k;
      const s = root.current.scale.x + (target.s - root.current.scale.x) * k;
      root.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={root}>
      <Float speed={1.4} rotationIntensity={0.2} floatIntensity={0.6}>
        <group ref={ring} scale={2.3}>
          <mesh geometry={a.ring.band.geometry} material={a.ring.band.material} />
          <mesh geometry={a.ring.stone.geometry} material={a.ring.stone.material} />
        </group>
      </Float>
      <group ref={orbit} rotation-x={0.35}>
        {ORBIT.map((t, i) => {
          const ang = (i / ORBIT.length) * Math.PI * 2;
          return (
            <GemModel key={t} type={t} position={[Math.cos(ang) * 4.4, Math.sin(ang * 2) * 0.4, Math.sin(ang) * 4.4]} scale={0.55} />
          );
        })}
      </group>
    </group>
  );
}
