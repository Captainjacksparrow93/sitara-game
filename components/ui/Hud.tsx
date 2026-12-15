"use client";
import { useEffect } from "react";
import { GAME } from "@/lib/config";
import { multiplierFor, useGame, type Popup } from "@/lib/store";

export function Hud() {
  const score = useGame((s) => s.score);
  const combo = useGame((s) => s.combo);
  const time = useGame((s) => s.timeLeft);
  const rush = useGame((s) => s.rushActive);
  const popups = useGame((s) => s.popups);
  const mult = multiplierFor(combo);
  const frac = Math.max(0, time / GAME.durationSec);
  const C = 2 * Math.PI * 44;

  return (
    <div className={`hud ${rush ? "rush" : ""}`}>
      <div className="hud-bar">
        <div className="hud-score glass">
          <span className="hud-label">Score</span>
          <span key={score} className="hud-score-val bump">
            {score.toLocaleString()}
          </span>
        </div>

        <div className={`hud-timer ${time <= 5 ? "urgent" : ""}`}>
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="44" className="ring-bg" />
            <circle cx="50" cy="50" r="44" className="ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
          </svg>
          <span>{time}</span>
        </div>

        <div className={`hud-combo glass ${mult > 1 ? "hot" : ""}`}>
          <span className="hud-label">Combo</span>
          <span className="hud-combo-val">
            {combo} <small>×{mult}</small>
          </span>
        </div>
      </div>

      {rush && <div className="rush-banner">✦ SITARA RUSH · DOUBLE POINTS ✦</div>}

      {popups.map((p) => (
        <PopupText key={p.id} p={p} />
      ))}
    </div>
  );
}

function PopupText({ p }: { p: Popup }) {
  useEffect(() => {
    const t = setTimeout(() => useGame.getState().removePopup(p.id), 900);
    return () => clearTimeout(t);
  }, [p.id]);
  return (
    <div className={`popup ${p.big ? "big" : ""}`} style={{ left: p.x, top: p.y, color: p.color }}>
      {p.text}
    </div>
  );
}
