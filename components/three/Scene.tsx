"use client";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import { useGame } from "@/lib/store";
import { fx } from "@/lib/fx";
import { round } from "@/lib/round";
import { durationFor } from "@/lib/config";
import { sfx } from "@/lib/audio";
import { TIER_SETTINGS, type Tier } from "@/lib/quality";
import { CatchGame } from "./CatchGame";
import { TossGame } from "./TossGame";
import { MatchGame } from "./MatchGame";
import { HeroGems } from "./HeroGems";
import { Bursts } from "./Bursts";
import { backdropTexture, dotTexture } from "./textures";

export function Scene({ tier }: { tier: Tier }) {
  const q = TIER_SETTINGS[tier];
  const phase = useGame((s) => s.phase);
  const mode = useGame((s) => s.mode);
  const inGame = phase === "playing" || phase === "countdown";
  const showHero = phase === "attract" || phase === "choose" || phase === "howto";

  return (
    <>
      <Backdrop />
      <fog attach="fog" args={["#2a0c28", 32, 95]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} color="#fff3e6" />
      <pointLight position={[-6, -3, 4]} intensity={30} color="#ff8fd0" distance={30} />
      <pointLight position={[6, 3, 2]} intensity={25} color="#c9b6ff" distance={30} />

      {/* A studio environment made of light panels gives facets something to sparkle with,
          and needs no HDR download (works on flaky venue Wi-Fi). */}
      <Environment key={q.envRes} resolution={q.envRes} frames={1}>
        <Lightformer form="ring" intensity={6} color="#ffffff" scale={8} position={[0, 4, -8]} />
        <Lightformer form="rect" intensity={4} color="#ffe2b0" scale={[20, 1.2, 1]} position={[0, 6, 2]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={3} color="#ffb3dc" scale={[2, 10, 1]} position={[-7, 0, 0]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={3} color="#d9c4ff" scale={[2, 10, 1]} position={[7, 0, 0]} rotation-y={-Math.PI / 2} />
        <Lightformer form="circle" intensity={8} color="#ffffff" scale={2} position={[3, -3, 6]} />
        <Lightformer form="circle" intensity={8} color="#ffffff" scale={1.5} position={[-3, 3, 6]} />
        <Lightformer form="rect" intensity={5} color="#ffffff" scale={[10, 0.6, 1]} position={[0, -5, 3]} rotation-x={-Math.PI / 2} />
      </Environment>

      <StarTunnel count={q.stars} />
      <Sparkles count={q.sparkles} scale={[22, 14, 10]} size={3} speed={0.35} color="#ffd98a" opacity={0.7} />

      {showHero && <HeroGems phase={phase} />}
      {inGame && mode === "catch" && <CatchGame />}
      {inGame && mode === "toss" && <TossGame />}
      {inGame && mode === "match" && <MatchGame />}
      <RoundClock />
      <Celebration active={phase === "results"} />
      <Bursts />
      <CameraRig still={inGame && mode !== "catch"} />

      {q.bloom && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.7} luminanceSmoothing={0.2} intensity={1.0} radius={0.7} />
          <Vignette eskil={false} offset={0.25} darkness={q.vignette ? 0.6 : 0} />
        </EffectComposer>
      )}
    </>
  );
}

function Backdrop() {
  const { scene } = useThree();
  useEffect(() => {
    scene.background = backdropTexture();
  }, [scene]);
  return null;
}

/** Runs the timer for whichever game is live. */
function RoundClock() {
  const lastSec = useRef(-1);
  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        if (s.phase === prev.phase) return;
        if (s.phase === "countdown") {
          round.duration = durationFor(s.mode);
          round.time = round.duration;
          round.elapsed = 0;
          round.running = false;
          s.setTime(round.duration);
        }
        if (s.phase === "playing") {
          round.running = true;
          lastSec.current = -1;
        } else {
          round.running = false;
        }
      }),
    [],
  );
  useFrame((_, rawDt) => {
    if (!round.running) return;
    // Real time, so a slow kiosk PC still gets an honest 45s round (cap only guards against tab sleep).
    const dt = Math.min(rawDt, 0.25);
    round.elapsed += dt;
    round.time -= dt;
    const sec = Math.max(0, Math.ceil(round.time));
    if (sec !== lastSec.current) {
      lastSec.current = sec;
      useGame.getState().setTime(sec);
      if (sec <= 5 && sec > 0) sfx.tick();
    }
    if (round.time <= 0) {
      round.running = false;
      sfx.end();
      const st = useGame.getState();
      st.setRush(false);
      st.setPhase("results");
    }
  });
  return null;
}

/** Gold and gem-coloured dust streaming toward the camera; speed follows game intensity. */
function StarTunnel({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const speed = useRef(6);
  const { positions, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = ["#fff3d6", "#f3cf7a", "#ffc2e2", "#e5d2ff"].map((c) => new THREE.Color(c));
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
    const d = speed.current * Math.min(dt, 0.1);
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
      <pointsMaterial map={dotTexture()} size={0.2} vertexColors transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  );
}

/** Fireworks of gem-coloured sparks behind the results card. */
function Celebration({ active }: { active: boolean }) {
  const next = useRef(0);
  const colors = ["#ffd25e", "#ff3d7f", "#2ee39a", "#5b84ff", "#eef6ff", "#e9b8f0"];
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

/** Gentle drift (off while aiming/matching) plus screen-shake when a bomb goes off. */
function CameraRig({ still }: { still: boolean }) {
  const { camera } = useThree();
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    fx.shake = Math.max(0, fx.shake - dt * 1.8);
    const s = fx.shake * fx.shake;
    const drift = still ? 0 : 1;
    camera.position.x = Math.sin(t * 0.21) * 0.25 * drift + (Math.random() - 0.5) * s * 0.9;
    camera.position.y = Math.cos(t * 0.17) * 0.18 * drift + (Math.random() - 0.5) * s * 0.9;
    camera.lookAt(camera.position.x * 0.5, camera.position.y * 0.5, -20);
  });
  return null;
}
