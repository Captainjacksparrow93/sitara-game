// The live round clock, shared by whichever game mode is running. Mutable on purpose:
// it's read and written every frame, and only whole-second changes are pushed to React state.
export const round = {
  running: false,
  time: 0,
  elapsed: 0,
  duration: 45,
};

export function addTime(sec: number) {
  round.time = Math.max(0, round.time + sec);
}
