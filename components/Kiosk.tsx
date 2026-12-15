"use client";
import { useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { ACESFilmicToneMapping } from "three";
import { Scene } from "./three/Scene";
import { useGame } from "@/lib/store";
import { GAME } from "@/lib/config";
import { startBackgroundSync } from "@/lib/sync";
import { unlockAudio } from "@/lib/audio";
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
  // Quality adapts to the device: start from a hardware hint, then watch the real frame rate.
  // First lower the render resolution; if it's still slow, switch off bloom and thin the particles.
  const [lite, setLite] = useState(false);
  const [dpr, setDpr] = useState(1.5);

  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
    if (new URLSearchParams(window.location.search).has("lite") || weak) {
      setLite(true);
      setDpr(1);
    } else {
      setDpr(Math.min(1.75, window.devicePixelRatio || 1));
    }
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
      <Canvas
        className="stage"
        dpr={dpr}
        camera={{ position: [0, 0, 8], fov: 55, near: 0.1, far: 200 }}
        gl={{ antialias: !lite, powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping }}
      >
        <PerformanceMonitor
          bounds={() => [45, 58]}
          flipflops={4}
          onDecline={() =>
            setDpr((d) => {
              if (d <= 1) setLite(true); // already at 1×: drop the expensive effects too
              return Math.max(1, Math.round((d - 0.25) * 100) / 100);
            })
          }
          onIncline={() => setDpr((d) => Math.min(lite ? 1.25 : 1.75, window.devicePixelRatio || 1, d + 0.25))}
          onFallback={() => {
            setLite(true);
            setDpr(1);
          }}
        />
        <Scene lite={lite} />
      </Canvas>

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
