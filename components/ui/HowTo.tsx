"use client";
import { useGame } from "@/lib/store";
import { GAME } from "@/lib/config";
import { GEMS, PRECIOUS } from "@/lib/gems";
import { sfx } from "@/lib/audio";
import { GemIcon } from "./GemIcon";

export function HowTo() {
  const player = useGame((s) => s.player);
  const first = player?.name.split(" ")[0] ?? "";
  return (
    <div className="screen howto">
      <div className="glass card">
        <h2>Welcome, {first} ✦</h2>
        <p className="muted">
          Treasures are flying toward you. <b>Tap them</b> to collect before they pass. You have <b>{GAME.durationSec} seconds</b>.
        </p>

        <div className="legend">
          {PRECIOUS.map((t) => (
            <div className="legend-item" key={t}>
              <GemIcon type={t} />
              <span>{GEMS[t].label}</span>
              <b>{GEMS[t].points}</b>
            </div>
          ))}
        </div>

        <div className="specials">
          <div className="special good">
            <GemIcon type="star" size={64} />
            <div>
              <b>Sitara Star · {GEMS.star.points}</b>
              <span>Starts a Sitara Rush – double points for 6 seconds!</span>
            </div>
          </div>
          <div className="special bad">
            <GemIcon type="onyx" size={64} />
            <div>
              <b>Cursed Onyx</b>
              <span>Don&apos;t touch! Costs 3 seconds and breaks your combo.</span>
            </div>
          </div>
        </div>

        <p className="tip">Chain catches without missing to build a combo – up to <b>×5 points</b>. Empty taps break it!</p>

        <button
          className="cta pulse"
          type="button"
          onClick={() => {
            sfx.go();
            useGame.getState().setPhase("countdown");
          }}
        >
          I&apos;m Ready
        </button>
      </div>
    </div>
  );
}
