"use client";
import { useEffect, useRef } from "react";
import { MILESTONES, MILESTONE_MAX, discountFor, durationFor } from "@/lib/config";
import { multiplierFor, useGame, type Popup } from "@/lib/store";
import { sfx } from "@/lib/audio";
import { fx } from "@/lib/fx";

const LABEL = { catch: "Combo", toss: "Streak", match: "Streak" } as const;
const HINT = { catch: "Tap the jewels · avoid the bombs!", toss: "Swipe up to throw a ring", match: "Swipe to swap jewels" } as const;

export function Hud() {
  const mode = useGame((s) => s.mode);
  const phase = useGame((s) => s.phase);
  const score = useGame((s) => s.score);
  const combo = useGame((s) => s.combo);
  const time = useGame((s) => s.timeLeft);
  const rush = useGame((s) => s.rushActive);
  const banner = useGame((s) => s.banner);
  const popups = useGame((s) => s.popups);
  const mult = multiplierFor(combo);
  const total = durationFor(mode);
  const frac = Math.max(0, Math.min(1, time / total));
  const C = 2 * Math.PI * 44;

  // Celebrate each milestone the moment it's crossed.
  const reached = useRef(0);
  useEffect(() => {
    const pct = discountFor(score);
    if (pct > reached.current) {
      reached.current = pct;
      sfx.milestone();
      fx.shake = Math.max(fx.shake, 0.25);
      useGame.getState().setBanner(`${pct}% OFF UNLOCKED`);
    }
  }, [score]);
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => useGame.getState().setBanner(null), 2600);
    return () => clearTimeout(t);
  }, [banner]);

  const fill = Math.min(1, score / MILESTONE_MAX);

  return (
    <div className={`hud ${rush ? "rush" : ""}`}>
      <div className="hud-bar">
        <div className="chip-box hud-score">
          <span className="hud-label">Score</span>
          <span key={score} className="hud-score-val bump">
            {score.toLocaleString()}
          </span>
        </div>

        <div className={`hud-timer ${phase === "playing" && time <= 5 ? "urgent" : ""}`}>
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="44" className="ring-bg" />
            <circle cx="50" cy="50" r="44" className="ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
          </svg>
          <span>{time}</span>
        </div>

        <div className={`chip-box hud-combo ${mult > 1 ? "hot" : ""}`}>
          <span className="hud-label">{LABEL[mode]}</span>
          <span className="hud-combo-val">
            {combo} <small>×{mult}</small>
          </span>
        </div>
      </div>

      <div className="milestone" aria-label="Discount milestones">
        <div className="ms-track">
          <div className="ms-fill" style={{ width: `calc(${fill * 100}% - 4px)` }} />
          {MILESTONES.map((m) => (
            <div
              key={m.score}
              className={`ms-mark ${score >= m.score ? "hit" : ""}`}
              style={{ left: `${(m.score / MILESTONE_MAX) * 100}%` }}
            >
              <div className="ms-dot">{score >= m.score ? "✓" : "✦"}</div>
              <div className="ms-tag">
                {m.pct}% OFF
                <small>{(m.score / 1000).toFixed(0)}k pts</small>
              </div>
            </div>
          ))}
        </div>
      </div>

      {rush && <div className="rush-banner">✦ SITARA RUSH · DOUBLE POINTS ✦</div>}
      {banner && (
        <div key={banner} className="banner">
          <div className="b-small">✦ Milestone reached ✦</div>
          <div className="b-big">{banner}</div>
        </div>
      )}
      {phase === "playing" && time > total - 4 && <div className="hint-bubble">{HINT[mode]}</div>}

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
