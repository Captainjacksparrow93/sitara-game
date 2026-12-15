"use client";
import type { ReactNode } from "react";
import { useGame } from "@/lib/store";
import { durationFor } from "@/lib/config";
import { GEMS, PRECIOUS } from "@/lib/gems";
import { MODES } from "@/lib/modes";
import { sfx } from "@/lib/audio";
import { GemIcon } from "./GemIcon";

export function HowTo() {
  const mode = useGame((s) => s.mode);
  const secs = durationFor(mode);

  let body: ReactNode;
  if (mode === "catch") {
    body = (
      <>
        <p className="muted">
          Jewels fly toward you. <b>Tap them</b> before they pass. You have <b>{secs} seconds</b>. Chain catches for up to <b>×4</b> (every 8 in a row).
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
            <GemIcon type="star" size={68} />
            <div>
              <b>Sitara Star · {GEMS.star.points}</b>
              <span>Starts a Sitara Rush: double points for 6 seconds!</span>
            </div>
          </div>
          <div className="special bad">
            <GemIcon type="bomb" size={76} />
            <div>
              <b>BOMB: don&apos;t tap!</b>
              <span>Black with a red ring, a skull and a lit fuse. Costs 3 seconds, 300 points and your combo.</span>
            </div>
          </div>
        </div>
      </>
    );
  } else if (mode === "toss") {
    body = (
      <div className="steps">
        <div className="step">
          <span className="n">1</span>
          <span>
            <b>Swipe up</b> from the bottom to throw a golden ring. A longer, faster swipe throws farther.
          </span>
        </div>
        <div className="step">
          <span className="n">2</span>
          <span>
            Land it on a velvet stand: near <b>150</b>, middle <b>250</b>, far <b>400</b>. Dead centre = <b>PERFECT ×1.5</b>.
          </span>
        </div>
        <div className="step">
          <span className="n">3</span>
          <span>
            Hit the glowing <b>golden stand</b> for <b>double points</b>. Ringers in a row build your multiplier. {secs} seconds!
          </span>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="steps">
        <div className="step">
          <span className="n">1</span>
          <span>
            <b>Swipe</b> a jewel onto its neighbour (or tap one, then the other) to swap them.
          </span>
        </div>
        <div className="step">
          <span className="n">2</span>
          <span>
            Line up <b>3 or more</b> of the same jewel to clear them. Match 4 = <b>+1 second</b>, match 5 = <b>+2 seconds</b>.
          </span>
        </div>
        <div className="step">
          <span className="n">3</span>
          <span>
            Keep matching within <b>4 seconds</b> to build your streak; chain reactions multiply points. {secs} seconds.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="screen howto">
      <div className="card">
        <div className="eyebrow">How to play</div>
        <h2>
          <em>{MODES[mode].title}</em>
        </h2>
        {body}
        <div className="goal">
          <span>Reach</span>
          <span className="chip c10">10,000 = 10% OFF</span>
          <span className="chip c20">20,000 = 20% OFF</span>
        </div>
        <div className="form-actions">
          <button type="button" className="ghost" onClick={() => useGame.getState().setPhase("choose")}>
            Other games
          </button>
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
    </div>
  );
}
