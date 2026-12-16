"use client";
import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { ACESFilmicToneMapping } from "three";
import { Scene } from "./three/Scene";
import { useGame } from "@/lib/store";
import { GAME } from "@/lib/config";
import { startBackgroundSync } from "@/lib/sync";
import { unlockAudio } from "@/lib/audio";
import { initialTier, rememberTier, lowerTier, higherTier, TIER_SETTINGS, type Tier } from "@/lib/quality";
import { setGemDetail } from "./three/gemAssets";
import { Attract } from "./ui/Attract";
import { Register } from "./ui/Register";
import { Choose } from "./ui/Choose";
import { HowTo } from "./ui/HowTo";
import { Countdown } from "./ui/Countdown";
import { Hud } from "./ui/Hud";
import { Results } from "./ui/Results";

export default function Kiosk() {
  const phase = useGame((s) => s.phase);
  const flash = useGame((s) => s.flash);
  // Quality adapts to the device: start from a hardware guess (GPU, cores, memory, last visit),
  // then watch the real frame rate. Resolution is trimmed first; if that isn't enough the whole tier drops.
  const [tier, setTier] = useState<Tier>("medium");
  const [dpr, setDpr] = useState(1);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false); // the GL context reads antialias once, so wait for the tier
  const cfg = TIER_SETTINGS[tier];
  const tierRef = useRef<Tier>("medium");
  const dprRef = useRef(1);
  const maxDpr = () => Math.min(TIER_SETTINGS[tierRef.current].maxDpr, window.devicePixelRatio || 1);
  const applyDpr = (d: number) => {
    dprRef.current = Math.round(d * 100) / 100;
    setDpr(dprRef.current);
  };
  const changeTier = (t: Tier) => {
    if (t === tierRef.current) return;
    tierRef.current = t;
    setTier(t);
    rememberTier(t);
    if (dprRef.current > maxDpr()) applyDpr(maxDpr());
  };

  useEffect(() => {
    const t = initialTier();
    tierRef.current = t;
    setTier(t);
    applyDpr(maxDpr());
    setReady(true);
    // Stop drawing while the tab is hidden or the screen is off: saves battery and heat.
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => setGemDetail(cfg.richGems), [cfg.richGems]);

  useEffect(() => {
    const stopSync = startBackgroundSync();
    // Kiosk hardening: no long-press menus, no pinch zoom, unlock audio on first touch.
    const noMenu = (e: Event) => e.preventDefault();
    const unlock = () => unlockAudio();
    document.addEventListener("contextmenu", noMenu);
    document.addEventListener("gesturestart", noMenu);
    window.addEventListener("pointerdown", unlock, { passive: true });
    return () => {
      stopSync();
      document.removeEventListener("contextmenu", noMenu);
      document.removeEventListener("gesturestart", noMenu);
      window.removeEventListener("pointerdown", unlock);
    };
  }, []);

  useIdleReset(phase);

  return (
    <div className="kiosk">
      {ready && (
        <Canvas
          className="stage"
          dpr={dpr}
          frameloop={visible ? "always" : "never"}
          camera={{ position: [0, 0, 8], fov: 55, near: 0.1, far: 200 }}
          gl={{ antialias: cfg.antialias, powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping }}
        >
          <PerformanceMonitor
            bounds={() => [45, 58]}
            flipflops={6}
            onDecline={() => {
              // Slow: lower resolution first, then drop to the next tier down.
              if (dprRef.current > 1) applyDpr(Math.max(1, dprRef.current - 0.25));
              else changeTier(lowerTier(tierRef.current));
            }}
            onIncline={() => {
              if (dprRef.current < maxDpr()) applyDpr(Math.min(maxDpr(), dprRef.current + 0.25));
              else changeTier(higherTier(tierRef.current));
            }}
            onFallback={() => {
              changeTier("low");
              applyDpr(1);
            }}
          />
          <Scene tier={tier} />
        </Canvas>
      )}

      {flash > 0 && <div key={flash} className="flash" />}

      <div className="overlay">
        {phase === "attract" && <Attract />}
        {phase === "register" && <Register />}
        {phase === "choose" && <Choose />}
        {phase === "howto" && <HowTo />}
        {phase === "countdown" && <Countdown />}
        {(phase === "playing" || phase === "countdown") && <Hud />}
        {phase === "results" && <Results />}
      </div>
    </div>
  );
}

/** Walk-away protection: return to the attract loop if nobody touches the screen. */
function useIdleReset(phase: string) {
  useEffect(() => {
    if (phase !== "register" && phase !== "choose" && phase !== "howto") return;
    let t = window.setTimeout(fire, GAME.idleResetSec * 1000);
    function fire() {
      useGame.getState().reset();
    }
    const bump = () => {
      clearTimeout(t);
      t = window.setTimeout(fire, GAME.idleResetSec * 1000);
    };
    window.addEventListener("pointerdown", bump);
    window.addEventListener("keydown", bump);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
    };
  }, [phase]);
}
