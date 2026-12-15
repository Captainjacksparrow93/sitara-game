"use client";
import { useEffect, useRef, useState } from "react";
import { GAME, rewardFor } from "@/lib/config";
import { useGame } from "@/lib/store";
import { cachedLeaderboard, savePlay, type ScoreResult } from "@/lib/sync";
import { displayName } from "@/lib/validate";
import { sfx } from "@/lib/audio";
import { Brand } from "./Brand";
import { Leaderboard } from "./Leaderboard";

export function Results() {
  const { score, gems, bestCombo, player, playId, startedAt } = useGame.getState();
  const [shown, setShown] = useState(0);
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [offline, setOffline] = useState(false);
  const [left, setLeft] = useState(GAME.resultsResetSec);
  const sent = useRef(false);
  const reward = rewardFor(score);

  // Count-up animation.
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1600);
      setShown(Math.round(score * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [score]);

  // Save the score (queued offline if needed) and fetch rank + leaderboard.
  useEffect(() => {
    if (sent.current || !player || !playId) return;
    sent.current = true;
    savePlay({
      id: playId,
      name: player.name,
      phone: player.phone,
      countryCode: GAME.countryCode,
      email: player.email || null,
      consent: player.consent,
      startedAt: startedAt ?? new Date().toISOString(),
      score,
      gems,
      bestCombo,
      durationSec: GAME.durationSec,
    }).then((r) => {
      if (r) setResult(r);
      else setOffline(true);
    });
  }, [player, playId, startedAt, score, gems, bestCombo]);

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

  const playAgain = () => {
    sfx.go();
    const s = useGame.getState();
    s.newRound();
    if (s.player && useGame.getState().playId) {
      void savePlay({
        id: useGame.getState().playId!,
        name: s.player.name,
        phone: s.player.phone,
        countryCode: GAME.countryCode,
        email: s.player.email || null,
        consent: s.player.consent,
        startedAt: useGame.getState().startedAt!,
      });
    }
    s.setPhase("howto");
  };

  const me = player ? { name: displayName(player.name), score } : null;
  // Offline: show the last known board with this player slotted in.
  const rows =
    result?.leaderboard ??
    (me ? [...cachedLeaderboard(), me].sort((a, b) => b.score - a.score) : cachedLeaderboard());

  return (
    <div className="screen results">
      <Brand size="sm" />
      <div className="results-grid">
        <div className="glass card result-card">
          <div className="muted">Well played, {player?.name.split(" ")[0]}</div>
          <div className="final-score">{shown.toLocaleString()}</div>
          <div className="stats">
            <div>
              <b>{gems}</b>
              <span>treasures</span>
            </div>
            <div>
              <b>{bestCombo}</b>
              <span>best combo</span>
            </div>
            <div>
              <b>{result ? `#${result.rank}` : "—"}</b>
              <span>{result ? `of ${result.total}` : offline ? "saved offline" : "ranking…"}</span>
            </div>
          </div>
          <div className="reward">
            <div className="reward-title">{reward.title}</div>
            <div className="reward-note">{reward.note}</div>
          </div>
          <div className="form-actions">
            <button className="ghost" type="button" onClick={() => useGame.getState().reset()}>
              Done
            </button>
            <button className="cta" type="button" onClick={playAgain}>
              Play Again
            </button>
          </div>
          <div className="auto-reset">Returning to start in {Math.max(0, left)}s</div>
        </div>
        <Leaderboard rows={rows} highlight={me} />
      </div>
    </div>
  );
}
