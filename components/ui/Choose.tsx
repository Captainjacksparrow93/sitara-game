"use client";
import { useGame } from "@/lib/store";
import { MODES, MODE_ORDER, type GameMode } from "@/lib/modes";
import { durationFor } from "@/lib/config";
import { startMode } from "@/lib/flow";
import { sfx } from "@/lib/audio";
import { GemIcon } from "./GemIcon";

function Art({ mode }: { mode: GameMode }) {
  if (mode === "catch")
    return (
      <div className="art-catch">
        <GemIcon type="diamond" size={74} />
        <GemIcon type="star" size={44} />
      </div>
    );
  if (mode === "toss")
    return (
      <svg viewBox="0 0 100 100" width="78%" aria-hidden>
        <ellipse cx="50" cy="80" rx="26" ry="6" fill="#2a0c28" opacity="0.6" />
        <rect x="47" y="34" width="6" height="46" rx="3" fill="#f3cf7a" />
        <ellipse cx="50" cy="60" rx="20" ry="7" fill="none" stroke="#f3cf7a" strokeWidth="5" />
        <ellipse cx="62" cy="22" rx="14" ry="5" fill="none" stroke="#fff0c9" strokeWidth="4" transform="rotate(-20 62 22)" />
        <path d="M20 34 q14 -22 32 -14" stroke="#fff" strokeWidth="2" strokeDasharray="3 4" fill="none" />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 100" width="78%" aria-hidden>
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <rect key={`${r}${c}`} x={14 + c * 25} y={14 + r * 25} width="22" height="22" rx="5" fill="#fff" opacity={r === 1 ? 0.32 : 0.12} />
        )),
      )}
      {[0, 1, 2].map((c) => (
        <circle key={c} cx={25 + c * 25} cy="50" r="8" fill="#ff3d7f" stroke="#fff" strokeWidth="1.5" />
      ))}
      <circle cx="25" cy="25" r="7" fill="#2ee39a" />
      <circle cx="75" cy="75" r="7" fill="#5b84ff" />
    </svg>
  );
}

export function Choose() {
  const player = useGame((s) => s.player);
  const first = player?.name.split(" ")[0] ?? "";
  return (
    <div className="screen choose on-dark">
      <div className="intro">
        <div className="eyebrow light">Hello {first} ✦ choose your game</div>
        <h2>
          How would you like to <em>sparkle?</em>
        </h2>
      </div>
      <div className="game-cards">
        {MODE_ORDER.map((m) => (
          <button
            key={m}
            type="button"
            className="game-card"
            data-mode={m}
            onClick={() => {
              sfx.go();
              startMode(m);
            }}
          >
            <div className="art">
              <Art mode={m} />
            </div>
            <div className="body">
              <div className="verb">
                {MODES[m].verb} · {durationFor(m)}s
              </div>
              <h3>{MODES[m].title}</h3>
              <p>{MODES[m].tagline}</p>
              <span className="cta">Play</span>
            </div>
          </button>
        ))}
      </div>
      <button type="button" className="ghost back" onClick={() => useGame.getState().reset()}>
        Not me? Start over
      </button>
    </div>
  );
}
