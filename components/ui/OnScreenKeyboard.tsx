"use client";
import { sfx } from "@/lib/audio";

export type KbLayout = "alpha" | "email" | "numeric";

const ALPHA = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const EMAIL = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];

/** Big-key keyboard for touch panels that don't pop up an OS keyboard. */
export function OnScreenKeyboard({
  layout,
  onKey,
  onBackspace,
  onNext,
  nextLabel = "Next",
}: {
  layout: KbLayout;
  onKey: (k: string) => void;
  onBackspace: () => void;
  onNext: () => void;
  nextLabel?: string;
}) {
  const press = (fn: () => void) => (e: React.PointerEvent) => {
    e.preventDefault(); // keep focus in the input
    sfx.tap();
    fn();
  };
  const Key = ({ k, label, cls = "", fn }: { k?: string; label?: string; cls?: string; fn?: () => void }) => (
    <button type="button" className={`key ${cls}`} onPointerDown={press(fn ?? (() => onKey(k!)))}>
      {label ?? k}
    </button>
  );

  if (layout === "numeric") {
    return (
      <div className="osk osk-num">
        {"123456789".split("").map((d) => (
          <Key key={d} k={d} />
        ))}
        <Key label="⌫" cls="fn" fn={onBackspace} />
        <Key k="0" />
        <Key label={nextLabel} cls="go" fn={onNext} />
      </div>
    );
  }

  const rows = layout === "alpha" ? ALPHA : EMAIL;
  return (
    <div className="osk">
      {rows.map((r, i) => (
        <div className="osk-row" key={i}>
          {r.split("").map((c) => (
            <Key key={c} k={c} />
          ))}
          {i === rows.length - 1 && <Key label="⌫" cls="fn wide" fn={onBackspace} />}
        </div>
      ))}
      <div className="osk-row">
        {layout === "email" ? (
          <>
            <Key k="@" cls="fn" />
            <Key k="." cls="fn" />
            <Key k="_" cls="fn" />
            <Key k="-" cls="fn" />
            <Key k="@gmail.com" cls="fn wider" />
            <Key k=".com" cls="fn wide" />
          </>
        ) : (
          <Key k=" " label="space" cls="space" />
        )}
        <Key label={nextLabel} cls="go wide" fn={onNext} />
      </div>
    </div>
  );
}
