"use client";
import { useCallback, useEffect, useMemo, useState } from "react";

type View = "players" | "sessions" | "coupons";
type Stats = { players: number; games: number; opted_in: number; coupons: number; redeemed: number };
type Data = { columns: string[]; rows: Record<string, unknown>[]; stats: Stats };

const TABS: { id: View; label: string }[] = [
  { id: "players", label: "Players" },
  { id: "sessions", label: "Game sessions" },
  { id: "coupons", label: "Coupons" },
];
const MODE_NAME: Record<string, string> = { catch: "Sparkle Catch", toss: "Ring Toss", match: "Jewel Match" };
const HEAD: Record<string, string> = {
  marketing_consent: "Opted in",
  games_played: "Games",
  best_catch: "Best catch",
  best_toss: "Best toss",
  best_match: "Best match",
  best_discount: "Best discount",
  first_seen: "First seen",
  last_played: "Last played",
  started_at: "Started",
  best_combo: "Best streak",
  discount_pct: "Discount",
  coupon_code: "Coupon",
  completed_at: "Completed",
  created_at: "Issued",
  redeemed_at: "Redeemed",
  redeemed_order: "Order",
  shopify: "Shopify",
};

/** Staff-only dashboard. Sign in with ADMIN_EMAIL / ADMIN_PASSWORD (set in Vercel). */
export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [view, setView] = useState<View>("players");
  const [data, setData] = useState<Data | null>(null);
  const [filter, setFilter] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async (v: View) => {
    setErr("");
    const res = await fetch(`/api/admin/data?view=${v}`, { cache: "no-store" });
    if (res.status === 401) return setAuthed(false);
    const json = await res.json().catch(() => ({}));
    if (!json.ok) return setErr(json.error || "Could not load data");
    setAuthed(true);
    setData(json);
  }, []);

  useEffect(() => {
    void load(view);
  }, [view, load]);

  const rows = useMemo(() => {
    if (!data) return [];
    const f = filter.trim().toLowerCase();
    return f ? data.rows.filter((r) => Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(f))) : data.rows;
  }, [data, filter]);

  if (authed === false) return <Login onDone={() => load(view)} />;

  const toggleRedeemed = async (code: string, redeemed: boolean) => {
    const res = await fetch("/api/admin/coupon", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, redeemed }),
    });
    if (res.ok) void load(view);
    else setErr("Could not update coupon");
  };

  const syncShopify = async () => {
    setErr("");
    const res = await fetch("/api/admin/shopify-sync", { method: "POST" });
    const j = (await res.json().catch(() => ({}))) as { synced?: number; remaining?: number; error?: string; errors?: string[] };
    if (j.error || j.errors?.length) setErr(j.error ?? `Synced ${j.synced ?? 0}; ${j.remaining} left. ${j.errors![0]}`);
    void load(view);
  };

  return (
    <div className="admin">
      <header className="admin-top">
        <div className="logo logo-plum" role="img" aria-label="Sitara by Vini" />
        <strong>Event dashboard</strong>
        <button
          className="btn outline"
          type="button"
          onClick={async () => {
            await fetch("/api/admin/logout", { method: "POST" });
            setAuthed(false);
            setData(null);
          }}
        >
          Sign out
        </button>
      </header>
      <main className="admin-main">
        {data && (
          <div className="stats-row">
            <Stat n={data.stats.players} label="Players" />
            <Stat n={data.stats.games} label="Games played" />
            <Stat n={data.stats.opted_in} label="Marketing opt-ins" />
            <Stat n={data.stats.coupons} label="Coupons won" />
            <Stat n={data.stats.redeemed} label="Coupons redeemed" />
          </div>
        )}
        <div className="tabs">
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`tab ${view === t.id ? "on" : ""}`} onClick={() => setView(t.id)}>
              {t.label}
            </button>
          ))}
          <span className="spacer" />
          <input placeholder="Search name, phone, code…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <button className="btn outline" type="button" onClick={() => load(view)}>
            Refresh
          </button>
          {view === "coupons" && (
            <button className="btn outline" type="button" onClick={syncShopify}>
              Sync to Shopify
            </button>
          )}
          <a className="btn" href={`/api/admin/data?view=${view}&format=csv`}>
            Download CSV
          </a>
        </div>
        {err && <p className="err">{err}</p>}
        {!data ? (
          <p>Loading…</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {data.columns.map((c) => (
                    <th key={c}>{HEAD[c] ?? c.replace(/_/g, " ")}</th>
                  ))}
                  {view === "coupons" && <th />}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    {data.columns.map((c) => (
                      <td key={c}>{cell(c, r[c])}</td>
                    ))}
                    {view === "coupons" && (
                      <td>
                        <button className="btn small outline" type="button" onClick={() => toggleRedeemed(String(r.code), !r.redeemed_at)}>
                          {r.redeemed_at ? "Undo" : "Mark redeemed"}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={data.columns.length + 1}>No rows yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

function cell(col: string, v: unknown) {
  if (v === null || v === undefined || v === "") return "—";
  if (col === "redeemed_at") return <span className="pill used">{new Date(String(v)).toLocaleString()}</span>;
  if (col.endsWith("_at") || col === "first_seen" || col === "last_played") {
    const d = new Date(String(v));
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString();
  }
  if (col === "mode") return MODE_NAME[String(v)] ?? String(v);
  if (col === "marketing_consent") return v ? "Yes" : "No";
  if (col === "discount_pct" || col === "best_discount") {
    const n = Number(v);
    return n > 0 ? <span className={`pill ${n >= 20 ? "p20" : "p10"}`}>{n}% off</span> : "—";
  }
  if (typeof v === "number") return v.toLocaleString();
  return String(v);
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="stat">
      <b>{n.toLocaleString()}</b>
      <span>{label}</span>
    </div>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="admin">
      <form
        className="admin-login"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          const res = await fetch("/api/admin/login", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const json = await res.json().catch(() => ({}));
          setBusy(false);
          if (json.ok) onDone();
          else setErr(json.error || "Sign-in failed");
        }}
      >
        <div className="logo logo-plum" role="img" aria-label="Sitara by Vini" />
        <h1>Staff sign-in</h1>
        <input type="email" placeholder="Admin email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {err && <p className="err">{err}</p>}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
