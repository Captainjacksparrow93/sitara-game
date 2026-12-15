"use client";
import { useEffect, useState } from "react";
import { useGame } from "@/lib/store";
import { sfx } from "@/lib/audio";
import { cachedLeaderboard, fetchLeaderboard } from "@/lib/sync";
import { MODES, MODE_ORDER } from "@/lib/modes";
import type { LeaderRow } from "@/lib/db";
import { Brand } from "./Brand";
import { Leaderboard } from "./Leaderboard";

const TAGLINES = [
  "Everyday Elegance, Effortlessly Yours",
  "A Little Sparkle, A Lot of You",
  "Made to Shine, Styled to Remember",
  "Your Everyday Dose of Glamour",
  "For the Sitara in You",
];

export function Attract() {
  const [idx, setIdx] = useState(0);
  const [boards, setBoards] = useState<Record<string, LeaderRow[]>>({});

  // Load all three boards, refresh every 30s, and rotate which one is shown.
  useEffect(() => {
    let alive = true;
    setBoards(Object.fromEntries(MODE_ORDER.map((m) => [m, cachedLeaderboard(m)])));
    const load = () =>
      MODE_ORDER.forEach((m) => fetchLeaderboard(m, 5).then((r) => alive && setBoards((b) => ({ ...b, [m]: r }))));
    load();
    const refresh = setInterval(load, 30_000);
    const rotate = setInterval(() => setIdx((i) => (i + 1) % MODE_ORDER.length), 6000);
    return () => {
      alive = false;
      clearInterval(refresh);
      clearInterval(rotate);
    };
  }, []);

  const start = () => {
    sfx.tap();
    useGame.getState().setPhase("register");
  };

  const mode = MODE_ORDER[idx];
  const line = [...TAGLINES, ...TAGLINES];

  return (
    <div className="screen attract on-dark" onPointerUp={start}>
      <div className="a-logo">
        <Brand />
      </div>

      {/* Empty on purpose: the 3D ring shows through here (see HeroGems attractLayout). */}
      <div className="a-stage" aria-hidden />

      <div className="a-cta">
        <div className="eyebrow light">Play · Score · Unlock your discount</div>
        <h1 className="headline">
          Three games. <em>One sparkling reward.</em>
        </h1>
        <div className="offer-pill">
          <span>
            ✦ <b>10,000</b> pts = <b>10% off</b>
          </span>
          <span>
            ✦ <b>20,000</b> pts = <b>20% off</b>
          </span>
        </div>
        <button className="cta gold pulse" type="button">
          Tap to Play
        </button>
      </div>

      <div className="a-board">
        <Leaderboard
          dark
          rows={boards[mode] ?? []}
          limit={5}
          eyebrow="Top Sparklers"
          title={MODES[mode].title}
          dots={{ count: MODE_ORDER.length, active: idx }}
        />
      </div>

      <div className="marquee a-marquee" aria-hidden>
        <div className="marquee-track">
          {line.map((t, i) => (
            <span key={i}>
              {t} <i>✦</i>
            </span>
          ))}
        </div>
      </div>

      <button
        className="fs-btn"
        type="button"
        aria-label="Toggle full screen"
        onPointerUp={(e) => {
          e.stopPropagation();
          if (document.fullscreenElement) void document.exitFullscreen();
          else void document.documentElement.requestFullscreen?.().catch(() => {});
        }}
      >
        ⛶
      </button>
    </div>
  );
}
