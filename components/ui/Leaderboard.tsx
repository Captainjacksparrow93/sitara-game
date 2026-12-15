import type { LeaderRow } from "@/lib/db";

export function Leaderboard({
  rows,
  highlight,
  title = "Today's Brightest",
  eyebrow,
  limit = 10,
  dark = false,
  dots,
  meRank,
}: {
  rows: LeaderRow[];
  highlight?: { name: string; score: number; discount?: number } | null;
  title?: string;
  eyebrow?: string;
  limit?: number;
  dark?: boolean;
  dots?: { count: number; active: number };
  /** The highlighted player's real rank; their row is pinned below the list if they're outside it. */
  meRank?: number | null;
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
            return (
              <li key={i} className={me ? "me" : ""}>
                <span className={`lb-rank r${i + 1}`}>{i + 1}</span>
                <span className="lb-name">{r.name}</span>
                <Badge d={r.discount ?? 0} />
                <span className="lb-score">{r.score.toLocaleString()}</span>
              </li>
            );
          })}
          {!marked && highlight && meRank && meRank > limit && (
            <>
              <li className="lb-gap" aria-hidden>
                · · ·
              </li>
              <li className="me">
                <span className="lb-rank">{meRank}</span>
                <span className="lb-name">{highlight.name}</span>
                <Badge d={highlight.discount ?? 0} />
                <span className="lb-score">{highlight.score.toLocaleString()}</span>
              </li>
            </>
          )}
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

function Badge({ d }: { d: number }) {
  return <span className={`lb-badge ${d >= 20 ? "b20" : d >= 10 ? "b10" : "none"}`}>{d > 0 ? `${d}% OFF ✦` : "—"}</span>;
}
