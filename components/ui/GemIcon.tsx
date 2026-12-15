import type { GemType } from "@/lib/gems";
import { GEMS } from "@/lib/gems";

/** Lightweight SVG glyphs for the 2D UI (legend, mode cards). */
export function GemIcon({ type, size = 44 }: { type: GemType; size?: number }) {
  const c = GEMS[type].color;
  const id = `g-${type}`;
  const body = (() => {
    switch (type) {
      case "pearl":
        return <circle cx="24" cy="24" r="15" fill={`url(#${id})`} />;
      case "star":
        return (
          <polygon points="24,5 29,18 43,18 32,27 36,41 24,33 12,41 16,27 5,18 19,18" fill={`url(#${id})`} stroke="#fff3c4" strokeWidth="1" />
        );
      case "ring":
        return (
          <g>
            <ellipse cx="24" cy="30" rx="13" ry="12" fill="none" stroke="url(#gold-band)" strokeWidth="4.5" />
            <polygon points="17,15 21,10 27,10 31,15 24,22" fill="#f4fbff" stroke="#b9d6ff" strokeWidth="1" />
          </g>
        );
      case "bomb":
        // Unmistakable: black ball, red warning ring, lit fuse, white skull.
        return (
          <g>
            <circle cx="22" cy="28" r="15" fill="#ff3b1f" opacity="0.28" />
            <circle cx="22" cy="28" r="12.5" fill="#161016" stroke="#ff3b30" strokeWidth="2.5" />
            <rect x="26" y="11" width="7" height="6" rx="1.5" transform="rotate(35 29 14)" fill="#3a3a3a" />
            <path d="M32 11 Q36 5 41 7" stroke="#c9a46a" strokeWidth="2" fill="none" />
            <circle cx="41.5" cy="6.5" r="3.4" fill="#ffd23d" />
            <circle cx="41.5" cy="6.5" r="1.6" fill="#fff" />
            <path d="M16.5 26 a5.5 5.5 0 1 1 11 0 v3 h-2 v2.5 h-7 V29 h-2 z" fill="#fff" />
            <circle cx="19.8" cy="26.4" r="1.6" fill="#161016" />
            <circle cx="24.2" cy="26.4" r="1.6" fill="#161016" />
          </g>
        );
      case "emerald":
        return (
          <g>
            <polygon points="16,7 32,7 40,15 40,33 32,41 16,41 8,33 8,15" fill={`url(#${id})`} />
            <polygon points="19,13 29,13 34,18 34,30 29,35 19,35 14,30 14,18" fill="none" stroke="#ffffff66" />
          </g>
        );
      case "ruby":
        return (
          <g>
            <path d="M24 42 C10 30 6 22 10 14 C14 7 21 9 24 15 C27 9 34 7 38 14 C42 22 38 30 24 42 Z" fill={`url(#${id})`} />
          </g>
        );
      case "sapphire":
        return (
          <g>
            <ellipse cx="24" cy="24" rx="12" ry="17" fill={`url(#${id})`} />
            <ellipse cx="24" cy="24" rx="6" ry="10" fill="none" stroke="#ffffff66" />
          </g>
        );
      default:
        return (
          <g>
            <polygon points="6,18 14,8 34,8 42,18 24,42" fill={`url(#${id})`} stroke="#9fb7d6" strokeWidth="0.8" />
            <path d="M6 18 H42 M14 8 L19 18 L24 42 L29 18 L34 8 M19 18 L24 8 L29 18" stroke="#7d93b5" fill="none" strokeWidth="0.8" />
          </g>
        );
    }
  })();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor={c} />
          <stop offset="100%" stopColor={type === "pearl" || type === "diamond" ? "#cdb9a8" : "#000000"} stopOpacity={type === "pearl" || type === "diamond" ? 1 : 0.6} />
        </radialGradient>
        <linearGradient id="gold-band" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff0c9" />
          <stop offset="50%" stopColor="#d9a74a" />
          <stop offset="100%" stopColor="#a8741f" />
        </linearGradient>
      </defs>
      {body}
    </svg>
  );
}
