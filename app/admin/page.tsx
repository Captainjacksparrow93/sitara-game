"use client";
import { useState } from "react";

type Lead = {
  name: string;
  phone: string;
  email: string | null;
  marketing_consent: boolean;
  plays: number;
  best_score: number | null;
  first_seen: string;
  last_seen: string;
};

/** Staff-only page: view and download captured leads. Protected by the ADMIN_KEY env var. */
export default function Admin() {
  const [key, setKey] = useState("");
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [err, setErr] = useState("");

  const load = async () => {
    setErr("");
    const res = await fetch("/api/admin/leads", { headers: { "x-admin-key": key } });
    if (!res.ok) return setErr(res.status === 401 ? "Wrong key" : "Could not load leads");
    setLeads((await res.json()).leads);
  };

  const download = async () => {
    const res = await fetch("/api/admin/leads?format=csv", { headers: { "x-admin-key": key } });
    if (!res.ok) return setErr("Download failed");
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `sitara-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="admin">
      <h1>Sitara Gem Rush · Leads</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <input type="password" placeholder="Admin key" value={key} onChange={(e) => setKey(e.target.value)} />
        <button type="submit">View leads</button>
        {leads && (
          <button type="button" onClick={download}>
            Download CSV
          </button>
        )}
      </form>
      {err && <p className="err">{err}</p>}
      {leads && (
        <>
          <p>
            {leads.length} unique players · {leads.reduce((n, l) => n + l.plays, 0)} games ·{" "}
            {leads.filter((l) => l.marketing_consent).length} opted in to marketing
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Opt-in</th>
                  <th>Plays</th>
                  <th>Best</th>
                  <th>Last played</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.phone}>
                    <td>{l.name}</td>
                    <td>{l.phone}</td>
                    <td>{l.email ?? ""}</td>
                    <td>{l.marketing_consent ? "Yes" : ""}</td>
                    <td>{l.plays}</td>
                    <td>{l.best_score ?? ""}</td>
                    <td>{new Date(l.last_seen).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
