// Shared by the browser form and the API so both apply the same rules.
import { isMode, type GameMode } from "./modes";

export type PlayInput = {
  id: string;
  mode?: GameMode;
  name: string;
  phone: string; // digits only, without country code
  countryCode: string; // e.g. "+91"
  email?: string | null;
  consent?: boolean;
  startedAt?: string;
  score?: number | null;
  gems?: number | null;
  bestCombo?: number | null;
  durationSec?: number | null;
};

const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,59}$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function cleanName(v: string) {
  return v.replace(/\s+/g, " ").trim();
}

export function validateName(v: string): string | null {
  const n = cleanName(v);
  if (!n) return "Please enter your name";
  if (n.length < 2) return "Name looks too short";
  if (!NAME_RE.test(n)) return "Please use letters only";
  return null;
}

export function validatePhone(digits: string, countryCode: string): string | null {
  const d = digits.replace(/\D/g, "");
  if (!d) return "Please enter your phone number";
  if (countryCode === "+91") {
    if (!/^[6-9]\d{9}$/.test(d)) return "Enter a valid 10-digit mobile number";
  } else if (!/^\d{6,14}$/.test(d)) {
    return "Enter a valid phone number";
  }
  return null;
}

export function validateEmail(v: string | null | undefined): string | null {
  const e = (v ?? "").trim();
  if (!e) return null; // optional
  if (e.length > 120 || !EMAIL_RE.test(e)) return "That email doesn't look right";
  return null;
}

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

/** Server-side: validate and normalise an incoming payload. */
export function parsePlay(body: unknown):
  | { ok: true; value: Required<Omit<PlayInput, "countryCode" | "mode">> & { phoneE164: string; mode: GameMode | null } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid body" };
  const b = body as Record<string, unknown>;
  if (!isUuid(b.id)) return { ok: false, error: "Invalid id" };
  const name = cleanName(String(b.name ?? ""));
  const cc = String(b.countryCode ?? "+91").trim();
  const phone = String(b.phone ?? "").replace(/\D/g, "");
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!/^\+\d{1,4}$/.test(cc)) return { ok: false, error: "Invalid country code" };
  const err = validateName(name) || validatePhone(phone, cc) || validateEmail(email);
  if (err) return { ok: false, error: err };

  const int = (v: unknown, max: number) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
  };
  let startedAt = new Date().toISOString();
  if (typeof b.startedAt === "string") {
    const t = Date.parse(b.startedAt);
    // Accept queued (offline) timestamps from the last 14 days.
    if (Number.isFinite(t) && Math.abs(Date.now() - t) < 14 * 864e5) startedAt = new Date(t).toISOString();
  }
  return {
    ok: true,
    value: {
      id: b.id,
      // No mode = lead captured at registration, before a game was chosen.
      mode: isMode(b.mode) ? b.mode : b.score != null ? "catch" : null,
      name,
      phone,
      phoneE164: `${cc}${phone}`,
      email: email || null,
      consent: b.consent === true,
      startedAt,
      score: int(b.score, 1_000_000),
      gems: int(b.gems, 10_000),
      bestCombo: int(b.bestCombo, 10_000),
      durationSec: int(b.durationSec, 600),
    },
  };
}

/** "Priya Sharma" -> "Priya S." for public leaderboards. */
export function displayName(full: string) {
  const parts = cleanName(full).split(" ");
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}
