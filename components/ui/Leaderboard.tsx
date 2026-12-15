import type { LeaderRow } from "@/lib/db";

export function Leaderboard({
  rows,
  highlight,
  title = "Today's Brightest",
  eyebrow,
  limit = 10,
  dark = false,
  dots,
}: {
  rows: LeaderRow[];
  highlight?: { name: string; score: number } | null;
  title?: string;
  eyebrow?: string;
  limit?: number;
  dark?: boolean;
  dots?: { count: number; active: number };
}) {
  let marked = false;
  return (
    <div className={`leaderboard ${dark ? "on-dark" : "card"}`}>
      <div className="lb-head">
        {eyebrow && <div className={`eyebrow ${dark ? "light" : ""}`}>{eyebrow}</div>}
        <div className="lb-title">{title}</div>
      </div>
      {rows.length === 0 ? (
        <div className="lb-empty">Be the first to shine ✦</div>
      ) : (
        <ol>
          {rows.slice(0, limit).map((r, i) => {
            const me = !marked && highlight && r.name === highlight.name && r.score === highlight.score;
            if (me) marked = true;
            const d = r.discount ?? 0;
            return (
              <li key={i} className={me ? "me" : ""}>
                <span className={`lb-rank r${i + 1}`}>{i + 1}</span>
                <span className="lb-name">{r.name}</span>
                <span className={`lb-badge ${d >= 20 ? "b20" : d >= 10 ? "b10" : "none"}`}>{d > 0 ? `${d}% OFF ✦` : "—"}</span>
                <span className="lb-score">{r.score.toLocaleString()}</span>
              </li>
            );
          })}
        </ol>
      )}
      {dots && (
        <div className="lb-tabs">
          {Array.from({ length: dots.count }, (_, i) => (
            <span key={i} className={i === dots.active ? "on" : ""} />
          ))}
        </div>
      )}
    </div>
  );
}
