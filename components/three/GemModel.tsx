"use client";
import type { ThreeElements } from "@react-three/fiber";
import type { GemType } from "@/lib/gems";
import { getGemAssets } from "./gemAssets";

type Props = ThreeElements["group"] & { type: GemType };

/** One collectible, ready to drop into any scene. Bombs and rings are multi-part models. */
export function GemModel({ type, ...props }: Props) {
  const a = getGemAssets();
  if (type === "bomb") {
    const b = a.bomb;
    return (
      <group {...props}>
        <sprite material={b.halo} scale={3.2} position={[0, 0, -0.6]} />
        <mesh geometry={b.body.geometry} material={b.body.material} />
        <mesh geometry={b.cap.geometry} material={b.cap.material} />
        <mesh geometry={b.fuse.geometry} material={b.fuse.material} />
        <sprite material={b.spark} scale={0.75} position={[0.44, 1.1, 0.05]} />
        <mesh geometry={b.warn.geometry} material={b.warn.material} />
        <sprite material={b.skull} scale={0.95} position={[0, -0.02, 0.8]} />
      </group>
    );
  }
  if (type === "ring") {
    return (
      <group {...props}>
        <mesh geometry={a.ring.band.geometry} material={a.ring.band.material} />
        <mesh geometry={a.ring.stone.geometry} material={a.ring.stone.material} />
      </group>
    );
  }
  return (
    <group {...props}>
      <mesh geometry={a[type].geometry} material={a[type].material} />
    </group>
  );
}
