import type { LeaderRow } from "@/lib/db";

export function Leaderboard({
  rows,
  highlight,
  title = "Today's Brightest",
  limit = 10,
}: {
  rows: LeaderRow[];
  highlight?: { name: string; score: number } | null;
  title?: string;
  limit?: number;
}) {
  let marked = false;
  return (
    <div className="leaderboard glass">
      <div className="lb-title">{title}</div>
      {rows.length === 0 ? (
        <div className="lb-empty">Be the first to shine ✦</div>
      ) : (
        <ol>
          {rows.slice(0, limit).map((r, i) => {
            const me = !marked && highlight && r.name === highlight.name && r.score === highlight.score;
            if (me) marked = true;
            return (
              <li key={i} className={me ? "me" : ""}>
                <span className={`lb-rank r${i + 1}`}>{i + 1}</span>
                <span className="lb-name">{r.name}</span>
                <span className="lb-score">{r.score.toLocaleString()}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
