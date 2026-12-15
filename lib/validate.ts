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
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function cleanName(v: string) {
  return v.replace(/\s+/g, " ").trim();
}

// ---------- Name ----------
// Catches keyboard mashing such as "Asdfb", "Adasdsa", "Frjrjee", "Qwerty", "Test", "Aaaa".
const KEYBOARD_RUNS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"];
// 3-letter keyboard runs that never occur in real names (common ones like "ert", "rty" are left out).
const KEYBOARD_TRIGRAMS = ["asd", "sdf", "dfg", "fgh", "ghj", "hjk", "jkl", "zxc", "xcv", "cvb", "vbn", "bnm", "qwe", "wqe", "lkj", "kjh", "jhg", "hgf", "gfd", "fds", "dsa", "mnb", "nbv", "bvc", "vcx", "cxz"];
const FAKE_WORDS = new Set([
  "test", "testing", "tester", "asdf", "qwerty", "abc", "abcd", "xyz", "name", "myname", "none", "null", "nil", "na", "nope",
  "user", "admin", "sample", "dummy", "fake", "demo", "guest", "player", "unknown", "anonymous", "hello", "hi", "xxx", "aaa",
]);

function keyboardRun(w: string, len: number) {
  for (const row of KEYBOARD_RUNS) {
    const rev = [...row].reverse().join("");
    for (let i = 0; i + len <= row.length; i++) {
      if (w.includes(row.slice(i, i + len)) || w.includes(rev.slice(i, i + len))) return true;
    }
  }
  return false;
}

/** Heuristics for a latin-script word that looks typed at random. */
function looksRandom(word: string) {
  const w = word.toLowerCase().replace(/[.'-]/g, "");
  if (!/^[a-z]+$/.test(w)) return false; // other scripts: don't second-guess
  if (FAKE_WORDS.has(w)) return true;
  if (/(.)\1\1/.test(w)) return true; // "aaa", "kkk"
  if (/(..)\1\1/.test(w)) return true; // "lalala"
  if (w.length >= 3 && !/[aeiouy]/.test(w)) return true; // no vowel at all: "frjk", "bcdf"
  if (/[^aeiouy]{5,}/.test(w)) return true; // "frjrj" (real names top out at 4: "Lakshmi")
  if (/([^aeiouy][^aeiouy])\1/.test(w)) return true; // "rjrj", "sdsd"
  if (keyboardRun(w, 4)) return true; // "asdf", "wert", "hjkl"
  if (KEYBOARD_TRIGRAMS.some((t) => w.includes(t))) return true; // "adasdsa", "asdfb"
  if (w.length >= 7 && new Set(w).size <= 3) return true; // "adasdsa"
  const vowels = (w.match(/[aeiouy]/g) || []).length;
  if (w.length >= 7 && vowels / w.length < 0.2) return true;
  return false;
}

export function validateName(v: string): string | null {
  const n = cleanName(v);
  if (!n) return "Please enter your name";
  if (!NAME_RE.test(n)) return "Please use letters only";
  const words = n.split(" ");
  const letters = n.replace(/[^\p{L}]/gu, "");
  if (letters.length < 3) return "Please enter your full name";
  if (words.length > 5) return "Name looks too long";
  if (words.some((w) => w.replace(/[.'-]/g, "").length === 0)) return "Please check your name";
  // Initials ("A.", "K") are fine, but the first word must be a real name.
  if (words[0].replace(/[.'-]/g, "").length < 2) return "Please start with your first name";
  if (words.some((w) => w.replace(/[.'-]/g, "").length >= 2 && looksRandom(w))) return "Please enter your real name";
  return null;
}

// ---------- Phone ----------
/** Strip a typed country code or trunk zero: "+91 98765…", "91 98765…", "098765…" → "98765…". */
export function normalizePhone(digits: string, countryCode: string) {
  let d = digits.replace(/\D/g, "");
  const cc = countryCode.replace(/\D/g, "");
  if (countryCode === "+91") {
    if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
    else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  } else if (cc && d.startsWith(cc) && d.length > cc.length + 6) {
    d = d.slice(cc.length);
  }
  return d;
}

/** Numbers nobody really has: 9999999999, 9876543210, 9999899888, 9898989898… */
function fakeNumber(d: string) {
  if (new Set(d).size <= 3) return true; // too few distinct digits
  if (/(\d)\1{4}/.test(d)) return true; // 5+ of the same digit in a row
  const counts: Record<string, number> = {};
  for (const ch of d) counts[ch] = (counts[ch] || 0) + 1;
  if (Math.max(...Object.values(counts)) >= Math.ceil(d.length * 0.6)) return true; // one digit dominates
  if ("01234567890123456789".includes(d) || "98765432109876543210".includes(d)) return true; // sequences
  if (/^(\d\d)\1{3,}/.test(d) || /^(\d{3})\1{2,}/.test(d)) return true; // repeating blocks: 9898989898, 123123123
  return false;
}

export function validatePhone(digits: string, countryCode: string): string | null {
  const raw = digits.replace(/\D/g, "");
  if (!raw) return "Please enter your phone number";
  const d = normalizePhone(raw, countryCode);
  if (countryCode === "+91") {
    if (d.length !== 10) return "Enter your 10-digit mobile number";
    if (!/^[6-9]/.test(d)) return "Indian mobile numbers start with 6, 7, 8 or 9";
  } else if (!/^\d{6,14}$/.test(d)) {
    return "Enter a valid phone number";
  }
  if (fakeNumber(d)) return "Please enter your real mobile number";
  return null;
}

// ---------- Email ----------
const EMAIL_STRICT_RE =
  /^(?!\.)(?!.*\.\.)[a-z0-9._%+-]{1,64}(?<!\.)@(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
const DISPOSABLE = new Set([
  "mailinator.com", "yopmail.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com", "tempmail.com",
  "temp-mail.org", "trashmail.com", "getnada.com", "dispostable.com", "maildrop.cc", "throwawaymail.com", "fakeinbox.com",
  "mintemail.com", "mohmal.com", "emailondeck.com", "tempail.com", "spam4.me", "mailnesia.com", "mytemp.email", "tempr.email",
  "example.com", "example.org", "test.com", "email.com", "abc.com", "xyz.com", "domain.com",
]);
// Frequent typos of the big providers, with the fix to suggest.
const TYPO_DOMAINS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmal.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com", "gmail.co": "gmail.com",
  "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmaill.com": "gmail.com", "gmai.com": "gmail.com", "gmail.in": "gmail.com",
  "yaho.com": "yahoo.com", "yahoo.co": "yahoo.com", "yahooo.com": "yahoo.com", "yhoo.com": "yahoo.com", "yahoo.con": "yahoo.com",
  "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmail.co": "hotmail.com", "hotmal.com": "hotmail.com",
  "outlok.com": "outlook.com", "outllook.com": "outlook.com", "outlook.co": "outlook.com", "rediffmail.co": "rediffmail.com",
  "icloud.co": "icloud.com", "iclod.com": "icloud.com",
};

export function validateEmail(v: string | null | undefined): string | null {
  const e = (v ?? "").trim().toLowerCase();
  if (!e) return null; // optional
  if (e.length > 120 || !EMAIL_STRICT_RE.test(e)) return "That email doesn't look right";
  const [local, domain] = e.split("@");
  if (TYPO_DOMAINS[domain]) return `Did you mean @${TYPO_DOMAINS[domain]}?`;
  if (DISPOSABLE.has(domain)) return "Please use your personal email";
  const l = local.replace(/[^a-z]/g, "");
  if (FAKE_WORDS.has(local) || (l.length >= 4 && (keyboardRun(l, 4) || /(.)\1\1\1/.test(l)))) return "Please use your real email";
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
  const phone = normalizePhone(String(b.phone ?? ""), String(b.countryCode ?? "+91").trim());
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
