"use client";
import { useEffect, useState } from "react";
import { useGame } from "@/lib/store";
import { sfx } from "@/lib/audio";

export function Countdown() {
  const [n, setN] = useState(3);
  useEffect(() => {
    sfx.count();
    const id = setInterval(() => {
      setN((v) => {
        const next = v - 1;
        if (next > 0) sfx.count();
        else if (next === 0) sfx.go();
        else {
          clearInterval(id);
          // Defer the store update so it doesn't run inside React's state updater.
          setTimeout(() => useGame.getState().setPhase("playing"), 0);
        }
        return next;
      });
    }, 800);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="screen countdown">
      <div key={n} className="count-num">
        {n > 0 ? n : "GO!"}
      </div>
    </div>
  );
}
