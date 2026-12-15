"use client";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { fx } from "@/lib/fx";
import { dotTexture } from "./textures";

const POOL = 10;
const PER = 60;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Slot = { life: number; vel: Float32Array; pts: THREE.Points<any, any> | null };

/** Pooled particle explosions triggered from fx.bursts. */
export function Bursts() {
  const slots = useRef<Slot[]>(
    Array.from({ length: POOL }, () => ({ life: 0, vel: new Float32Array(PER * 3), pts: null })),
  );
  const next = useRef(0);
  const geos = useMemo(
    () =>
      Array.from({ length: POOL }, () => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PER * 3), 3));
        return g;
      }),
    [],
  );
  const mats = useMemo(
    () =>
      Array.from(
        { length: POOL },
        () =>
          new THREE.PointsMaterial({
            size: 0.3,
            map: dotTexture(),
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            color: "#ffffff",
            sizeAttenuation: true,
          }),
      ),
    [],
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1); // real speed down to 10 fps on weak devices
    while (fx.bursts.length) {
      const b = fx.bursts.shift()!;
      const slot = slots.current[next.current];
      next.current = (next.current + 1) % POOL;
      if (!slot.pts) continue;
      const arr = slot.pts.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < PER; i++) {
        arr[i * 3] = b.pos.x;
        arr[i * 3 + 1] = b.pos.y;
        arr[i * 3 + 2] = b.pos.z;
        const dir = new THREE.Vector3().randomDirection().multiplyScalar(b.power * (0.4 + Math.random()));
        slot.vel.set([dir.x, dir.y, dir.z], i * 3);
      }
      slot.pts.geometry.attributes.position.needsUpdate = true;
      const m = slot.pts.material as THREE.PointsMaterial;
      m.color.set(b.color).multiplyScalar(2.2); // >1 so it blooms
      slot.life = 1;
      slot.pts.visible = true;
    }
    for (const slot of slots.current) {
      if (!slot.pts || slot.life <= 0) continue;
      slot.life -= dt * 1.5;
      const arr = slot.pts.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length; i++) {
        arr[i] += slot.vel[i] * dt;
        slot.vel[i] *= 0.94;
      }
      slot.pts.geometry.attributes.position.needsUpdate = true;
      const m = slot.pts.material as THREE.PointsMaterial;
      m.opacity = Math.max(0, slot.life);
      m.size = 0.18 + slot.life * 0.32;
      if (slot.life <= 0) slot.pts.visible = false;
    }
  });

  return (
    <>
      {geos.map((g, i) => (
        <points
          key={i}
          geometry={g}
          material={mats[i]}
          visible={false}
          frustumCulled={false}
          ref={(p) => {
            slots.current[i].pts = p;
          }}
        />
      ))}
    </>
  );
}
