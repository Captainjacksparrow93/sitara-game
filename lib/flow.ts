"use client";
import { GAME } from "./config";
import type { GameMode } from "./modes";
import { useGame, uuid } from "./store";
import { savePlay } from "./sync";

/** Save the lead as soon as the form is submitted, before any game is chosen. */
export function saveLead() {
  const p = useGame.getState().player;
  if (!p) return;
  void savePlay({
    id: uuid(),
    name: p.name,
    phone: p.phone,
    countryCode: GAME.countryCode,
    email: p.email || null,
    consent: p.consent,
    startedAt: new Date().toISOString(),
  });
}

/** Open a new game session for the chosen mode and show its how-to card. */
export function startMode(mode: GameMode) {
  const s = useGame.getState();
  s.setMode(mode);
  s.newRound();
  const { playId, startedAt, player } = useGame.getState();
  if (player && playId) {
    void savePlay({
      id: playId,
      mode,
      name: player.name,
      phone: player.phone,
      countryCode: GAME.countryCode,
      email: player.email || null,
      consent: player.consent,
      startedAt: startedAt!,
    });
  }
  s.setPhase("howto");
}
