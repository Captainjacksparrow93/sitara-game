"use client";
import { useEffect, useState } from "react";
import { useGame } from "@/lib/store";
import { sfx } from "@/lib/audio";
import { cachedLeaderboard, fetchLeaderboard } from "@/lib/sync";
import type { LeaderRow } from "@/lib/db";
import { Brand } from "./Brand";
import { Leaderboard } from "./Leaderboard";

export function Attract() {
  const [rows, setRows] = useState<LeaderRow[]>([]);

  useEffect(() => {
    setRows(cachedLeaderboard());
    let alive = true;
    const load = () => fetchLeaderboard(5).then((r) => alive && setRows(r));
    load();
    const id = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const start = () => {
    sfx.tap();
    useGame.getState().setPhase("register");
  };

  return (
    <div className="screen attract" onPointerUp={start}>
      <div className="attract-top">
        <Brand />
        <div className="tagline">
          <span>Gem Rush</span>
        </div>
      </div>

      <div className="attract-bottom">
        <p className="lede">Catch the falling treasures. Dodge the cursed onyx. Win something that sparkles.</p>
        <button className="cta pulse" type="button">
          Tap to Play
        </button>
        <div className="attract-lb">
          <Leaderboard rows={rows} limit={5} title="Top Sparklers" />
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
