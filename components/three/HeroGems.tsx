"use client";
import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import type { Phase } from "@/lib/store";
import { GEM_ORDER, type GemType } from "@/lib/gems";
import { getGemAssets } from "./gemAssets";

const ORBIT: GemType[] = GEM_ORDER.filter((t) => t !== "onyx");

/** The showpiece: a large brilliant diamond with a halo of orbiting gems. */
export function HeroGems({ phase }: { phase: Phase }) {
  const assets = getGemAssets();
  const root = useRef<THREE.Group>(null);
  const diamond = useRef<THREE.Mesh>(null);
  const orbit = useRef<THREE.Group>(null);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (diamond.current) {
      diamond.current.rotation.y += dt * 0.6;
      diamond.current.rotation.z = Math.sin(t * 0.5) * 0.12;
    }
    if (orbit.current) {
      orbit.current.rotation.y += dt * 0.35;
      orbit.current.children.forEach((c, i) => {
        c.rotation.x += dt * (0.8 + i * 0.1);
        c.rotation.y += dt * 1.1;
      });
    }
    if (root.current) {
      // Attract: centre stage. How-to: recede and glow softly through the glass card.
      const target = phase === "attract" ? { y: 0.3, z: 0, s: 1 } : { y: 0, z: -16, s: 0.9 };
      const k = Math.min(1, dt * 2.5);
      root.current.position.y += (target.y - root.current.position.y) * k;
      root.current.position.z += (target.z - root.current.position.z) * k;
      const s = root.current.scale.x + (target.s - root.current.scale.x) * k;
      root.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={root}>
      <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.6}>
        <mesh ref={diamond} geometry={assets.diamond.geometry} material={assets.diamond.material} scale={2.1} rotation-x={0.18} />
      </Float>
      <group ref={orbit} rotation-x={0.35}>
        {ORBIT.map((t, i) => {
          const a = (i / ORBIT.length) * Math.PI * 2;
          return (
            <mesh
              key={t}
              geometry={assets[t].geometry}
              material={assets[t].material}
              position={[Math.cos(a) * 4.2, Math.sin(a * 2) * 0.4, Math.sin(a) * 4.2]}
              scale={0.55}
            />
          );
        })}
      </group>
    </group>
  );
}
