"use client";
import { useEffect, useRef, useState } from "react";
import { GAME } from "@/lib/config";
import { useGame } from "@/lib/store";
import { sfx } from "@/lib/audio";
import { savePlay } from "@/lib/sync";
import { cleanName, validateEmail, validateName, validatePhone } from "@/lib/validate";
import { Brand } from "./Brand";
import { OnScreenKeyboard, type KbLayout } from "./OnScreenKeyboard";

type Field = "name" | "phone" | "email";
const LAYOUT: Record<Field, KbLayout> = { name: "alpha", phone: "numeric", email: "email" };
const ORDER: Field[] = ["name", "phone", "email"];

const titleCase = (s: string) => s.replace(/(^|[\s'-])(\p{L})/gu, (_, p, c) => p + c.toUpperCase());

export function Register() {
  const prev = useGame((s) => s.player);
  const [vals, setVals] = useState({ name: prev?.name ?? "", phone: prev?.phone ?? "", email: prev?.email ?? "" });
  const [consent, setConsent] = useState(prev?.consent ?? false);
  const [focus, setFocus] = useState<Field>("name");
  const [touched, setTouched] = useState<Record<Field, boolean>>({ name: false, phone: false, email: false });
  const [submitting, setSubmitting] = useState(false);
  const refs = { name: useRef<HTMLInputElement>(null), phone: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null) };

  const errors = {
    name: validateName(vals.name),
    phone: validatePhone(vals.phone, GAME.countryCode),
    email: validateEmail(vals.email),
  };
  const valid = !errors.name && !errors.phone && !errors.email;

  useEffect(() => {
    refs[focus].current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const set = (f: Field, v: string) => {
    if (f === "name") v = titleCase(v.replace(/[^\p{L}\p{M} .'-]/gu, "").replace(/\s{2,}/g, " ")).slice(0, 60);
    if (f === "phone") v = v.replace(/\D/g, "").slice(0, GAME.countryCode === "+91" ? 10 : 14);
    if (f === "email") v = v.replace(/\s/g, "").slice(0, 120);
    setVals((s) => ({ ...s, [f]: v }));
  };

  const goNext = () => {
    setTouched((t) => ({ ...t, [focus]: true }));
    const i = ORDER.indexOf(focus);
    if (errors[focus]) return;
    if (i < ORDER.length - 1) setFocus(ORDER[i + 1]);
    else submit();
  };

  const submit = async () => {
    setTouched({ name: true, phone: true, email: true });
    if (!valid || submitting) return;
    setSubmitting(true);
    sfx.go();
    const player = { name: cleanName(vals.name), phone: vals.phone, email: vals.email.trim().toLowerCase(), consent };
    const store = useGame.getState();
    store.register(player);
    store.newRound();
    const { playId, startedAt } = useGame.getState();
    // Fire-and-forget: the lead is safely queued locally even if the network is down.
    void savePlay({
      id: playId!,
      name: player.name,
      phone: player.phone,
      countryCode: GAME.countryCode,
      email: player.email || null,
      consent: player.consent,
      startedAt: startedAt!,
    });
    store.setPhase("howto");
  };

  const field = (f: Field, label: string, opts: { placeholder: string; type?: string; optional?: boolean; prefix?: string }) => {
    const showErr = touched[f] && errors[f];
    return (
      <label className={`field ${focus === f ? "focused" : ""} ${showErr ? "invalid" : ""}`} onPointerDown={() => setFocus(f)}>
        <span className="field-label">
          {label} {opts.optional ? <em>(optional)</em> : <b>*</b>}
        </span>
        <span className="field-box">
          {opts.prefix && <span className="prefix">{opts.prefix}</span>}
          <input
            ref={refs[f]}
            value={vals[f]}
            placeholder={opts.placeholder}
            type={opts.type ?? "text"}
            inputMode={GAME.onScreenKeyboard ? "none" : f === "phone" ? "numeric" : f === "email" ? "email" : "text"}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize={f === "name" ? "words" : "none"}
            spellCheck={false}
            onFocus={() => setFocus(f)}
            onBlur={() => setTouched((t) => ({ ...t, [f]: true }))}
            onChange={(e) => set(f, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                goNext();
              }
            }}
          />
        </span>
        <span className="field-err">{showErr || " "}</span>
      </label>
    );
  };

  return (
    <div className="screen register">
      <Brand size="sm" />
      <form
        className="glass card form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2>Join the Gem Rush</h2>
        <p className="muted">Enter your details to play &amp; appear on the leaderboard.</p>
        {field("name", "Your name", { placeholder: "e.g. Ananya Sharma" })}
        {field("phone", "Mobile number", { placeholder: GAME.countryCode === "+91" ? "98765 43210" : "Phone number", type: "tel", prefix: GAME.countryCode })}
        {field("email", "Email", { placeholder: "you@example.com", type: "email", optional: true })}

        <label className="consent" onPointerDown={(e) => e.stopPropagation()}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            Send me new collections &amp; offers from {GAME.brand}. Your details are used only by {GAME.brand} and never shared.
          </span>
        </label>

        <div className="form-actions">
          <button type="button" className="ghost" onClick={() => useGame.getState().reset()}>
            Back
          </button>
          <button type="submit" className="cta" disabled={!valid || submitting}>
            Let&apos;s Play ✦
          </button>
        </div>
      </form>

      {GAME.onScreenKeyboard && (
        <OnScreenKeyboard
          layout={LAYOUT[focus]}
          nextLabel={focus === "email" || (focus === "phone" && valid && !vals.email) ? "Play" : "Next"}
          onKey={(k) => set(focus, vals[focus] + (focus === "name" ? k.toLowerCase() : k))}
          onBackspace={() => set(focus, vals[focus].slice(0, -1))}
          onNext={() => (focus === "phone" && valid && !vals.email ? submit() : goNext())}
        />
      )}
    </div>
  );
}
