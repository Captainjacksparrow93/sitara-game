"use client";
import { useEffect, useRef, useState } from "react";
import { GAME, MILESTONES, couponCode, discountFor, durationFor } from "@/lib/config";
import { useGame } from "@/lib/store";
import { cachedLeaderboard, savePlay, type ScoreResult } from "@/lib/sync";
import { displayName } from "@/lib/validate";
import { MODES } from "@/lib/modes";
import { startMode } from "@/lib/flow";
import { sfx } from "@/lib/audio";
import { Brand } from "./Brand";
import { Leaderboard } from "./Leaderboard";

const STAT_LABEL = { catch: "treasures", toss: "ringers", match: "matches" } as const;

export function Results() {
  const { score, gems, bestCombo, player, playId, startedAt, mode } = useGame.getState();
  const [shown, setShown] = useState(0);
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [offline, setOffline] = useState(false);
  const [left, setLeft] = useState(GAME.resultsResetSec);
  const sent = useRef(false);
  // Keep the board on screen however many people have played.
  const [limit] = useState(() => (window.innerHeight > window.innerWidth ? 5 : 8));

  const pct = discountFor(score);
  // The server issues the coupon; offline, the same code is derived locally from the session id.
  // Online, the server's answer is final (one coupon per customer, anti-cheat checks).
  const coupon: ScoreResult["coupon"] = result ? result.coupon : pct > 0 && playId ? { code: couponCode(playId, pct), pct } : null;
  const next = MILESTONES.find((m) => score < m.score);

  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1600);
      setShown(Math.round(score * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    if (pct > 0) setTimeout(() => sfx.milestone(), 1500);
    return () => cancelAnimationFrame(raf);
  }, [score, pct]);

  // Save the final score (queued offline if needed) and fetch rank + leaderboard.
  useEffect(() => {
    if (sent.current || !player || !playId) return;
    sent.current = true;
    savePlay({
      id: playId,
      mode,
      name: player.name,
      phone: player.phone,
      countryCode: GAME.countryCode,
      email: player.email || null,
      consent: player.consent,
      startedAt: startedAt ?? new Date().toISOString(),
      score,
      gems,
      bestCombo,
      durationSec: durationFor(mode),
    }).then((r) => {
      if (r) setResult(r);
      else setOffline(true);
    });
  }, [player, playId, startedAt, score, gems, bestCombo, mode]);

  // Auto-return to the attract loop.
  useEffect(() => {
    const id = setInterval(() => setLeft((v) => v - 1), 1000);
    const bump = () => setLeft(GAME.resultsResetSec);
    window.addEventListener("pointerdown", bump);
    return () => {
      clearInterval(id);
      window.removeEventListener("pointerdown", bump);
    };
  }, []);
  useEffect(() => {
    if (left <= 0) useGame.getState().reset();
  }, [left]);

  const me = player ? { name: displayName(player.name), score, discount: pct } : null;
  const rows =
    result?.leaderboard ??
    (me
      ? [...cachedLeaderboard(mode).filter((r) => r.name !== me.name || r.score > me.score), me].sort((a, b) => b.score - a.score)
      : cachedLeaderboard(mode));

  return (
    <div className="screen results on-dark">
      <Brand size="sm" />
      <div className="results-grid">
        <div className="card result-card">
          <div className="eyebrow">
            {MODES[mode].title} · well played, {player?.name.split(" ")[0]}
          </div>
          <div className="final-score">{shown.toLocaleString()}</div>
          <div className="stats">
            <div>
              <b>{gems}</b>
              <span>{STAT_LABEL[mode]}</span>
            </div>
            <div>
              <b>{bestCombo}</b>
              <span>best streak</span>
            </div>
            <div>
              <b>{result?.rank ? `#${result.rank}` : "—"}</b>
              <span>{result?.rank ? `of ${result.total}` : result ? "not ranked" : offline ? "saved offline" : "ranking…"}</span>
            </div>
          </div>

          {coupon && (coupon.pct > 0) ? (
            <div className="coupon" data-testid="coupon">
              <div className="pct">{coupon.pct}% OFF</div>
              <div className="code">{coupon.code}</div>
              {coupon.redeemed ? (
                <div className="applied">✓ Already redeemed · one coupon per customer</div>
              ) : (
                <>
                  <div className="applied">✓ Coupon applied to your number</div>
                  <div className="note">
                    {coupon.pct > pct ? "You keep your best coupon. " : ""}Show this code at the Sitara by Vini counter to redeem.
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="so-close">
              {!next ? (
                <>Great score! Please see our staff at the counter.</>
              ) : (
                <>
              So close! You needed <b>{(next!.score - score).toLocaleString()} more points</b> for <b>{next!.pct}% off</b>. Try another round
              or a different game!
                </>
              )}
            </div>
          )}

          <div className="form-actions">
            <button className="ghost" type="button" onClick={() => useGame.getState().reset()}>
              Done
            </button>
            <button
              className="ghost"
              type="button"
              onClick={() => {
                sfx.tap();
                useGame.getState().setPhase("choose");
              }}
            >
              Other games
            </button>
            <button
              className="cta"
              type="button"
              onClick={() => {
                sfx.go();
                startMode(mode);
              }}
            >
              Play Again
            </button>
          </div>
          <div className="auto-reset">Returning to start in {Math.max(0, left)}s</div>
        </div>
        <Leaderboard
          rows={rows}
          highlight={me}
          meRank={result?.rank ?? (me ? rows.findIndex((r) => r === me) + 1 : null)}
          limit={limit}
          eyebrow="Leaderboard"
          title={MODES[mode].title}
        />
      </div>
    </div>
  );
}
