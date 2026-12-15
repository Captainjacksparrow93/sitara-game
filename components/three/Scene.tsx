"use client";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import { useGame } from "@/lib/store";
import { fx } from "@/lib/fx";
import { GameField } from "./GameField";
import { HeroGems } from "./HeroGems";
import { Bursts } from "./Bursts";
import { dotTexture } from "./dotTexture";

export function Scene({ lite }: { lite: boolean }) {
  const phase = useGame((s) => s.phase);
  const showHero = phase === "attract" || phase === "howto";

  return (
    <>
      <color attach="background" args={["#05030a"]} />
      <fog attach="fog" args={["#05030a", 30, 90]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} color="#fff3dc" />
      <pointLight position={[-6, -3, 4]} intensity={30} color="#ff6fb0" distance={30} />
      <pointLight position={[6, 3, 2]} intensity={30} color="#7fb2ff" distance={30} />

      {/* A studio-style environment built from light panels: gives facets something to sparkle with,
          and needs no HDR download (works on flaky venue Wi-Fi). */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="ring" intensity={6} color="#ffffff" scale={8} position={[0, 4, -8]} />
        <Lightformer form="rect" intensity={4} color="#ffe2b0" scale={[20, 1.2, 1]} position={[0, 6, 2]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={3} color="#ffb3dc" scale={[2, 10, 1]} position={[-7, 0, 0]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={3} color="#a8ccff" scale={[2, 10, 1]} position={[7, 0, 0]} rotation-y={-Math.PI / 2} />
        <Lightformer form="circle" intensity={8} color="#ffffff" scale={2} position={[3, -3, 6]} />
        <Lightformer form="circle" intensity={8} color="#ffffff" scale={1.5} position={[-3, 3, 6]} />
        <Lightformer form="rect" intensity={5} color="#ffffff" scale={[10, 0.6, 1]} position={[0, -5, 3]} rotation-x={-Math.PI / 2} />
        <Lightformer form="ring" intensity={4} color="#ffd6f0" scale={4} position={[0, 0, 9]} rotation-y={Math.PI} />
      </Environment>

      <StarTunnel count={lite ? 700 : 1600} />
      <Sparkles count={lite ? 40 : 90} scale={[22, 14, 10]} size={3} speed={0.35} color="#ffd98a" opacity={0.7} />

      {showHero && <HeroGems phase={phase} />}
      <Celebration active={phase === "results"} />
      <GameField />
      <Bursts />
      <CameraRig />

      {!lite && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.62} luminanceSmoothing={0.2} intensity={1.15} radius={0.72} />
          <Vignette eskil={false} offset={0.22} darkness={0.75} />
        </EffectComposer>
      )}
    </>
  );
}

/** Golden star-dust streaming toward the camera; speed follows game intensity. */
function StarTunnel({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const speed = useRef(6);
  const { positions, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = ["#fff6e0", "#ffd98a", "#ffc2e2", "#cfe2ff"].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.pow(Math.random(), 0.7) * 38;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = Math.sin(a) * r * 0.75;
      positions[i * 3 + 2] = -150 + Math.random() * 160;
      const c = palette[i % palette.length];
      colors.set([c.r, c.g, c.b], i * 3);
    }
    return { positions, colors };
  }, [count]);

  useFrame((_, dt) => {
    const pts = ref.current;
    if (!pts) return;
    speed.current += (fx.speed - speed.current) * Math.min(1, dt * 2);
    const arr = pts.geometry.attributes.position.array as Float32Array;
    const d = speed.current * Math.min(dt, 0.05);
    for (let i = 2; i < arr.length; i += 3) {
      arr[i] += d;
      if (arr[i] > 10) arr[i] -= 160;
    }
    pts.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial map={dotTexture()} size={0.22} vertexColors transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  );
}

/** Fireworks of gem-coloured sparks behind the results card. */
function Celebration({ active }: { active: boolean }) {
  const next = useRef(0);
  const colors = ["#ffcc4d", "#ff2d6f", "#22e28c", "#4f7dff", "#e8f4ff", "#f3b4c9"];
  useFrame((state) => {
    if (!active) {
      next.current = 0;
      return;
    }
    const t = state.clock.elapsedTime;
    if (next.current === 0) next.current = t;
    if (t < next.current) return;
    next.current = t + 0.35 + Math.random() * 0.5;
    fx.bursts.push({
      pos: new THREE.Vector3((Math.random() * 2 - 1) * 9, Math.random() * 6 - 1, -12 - Math.random() * 6),
      color: colors[(Math.random() * colors.length) | 0],
      count: 60,
      power: 10,
    });
  });
  return null;
}

/** Gentle drift plus screen-shake when an onyx is hit. */
function CameraRig() {
  const { camera } = useThree();
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    fx.shake = Math.max(0, fx.shake - dt * 1.8);
    const s = fx.shake * fx.shake;
    camera.position.x = Math.sin(t * 0.21) * 0.25 + (Math.random() - 0.5) * s * 0.9;
    camera.position.y = Math.cos(t * 0.17) * 0.18 + (Math.random() - 0.5) * s * 0.9;
    camera.lookAt(0, 0, -20);
  });
  return null;
}
