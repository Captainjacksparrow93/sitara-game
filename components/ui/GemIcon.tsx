import type { GemType } from "@/lib/gems";
import { GEMS } from "@/lib/gems";

/** Lightweight SVG gem glyphs for the 2D UI (legend, HUD). */
export function GemIcon({ type, size = 44 }: { type: GemType; size?: number }) {
  const c = GEMS[type].color;
  const id = `g-${type}`;
  const body = (() => {
    switch (type) {
      case "pearl":
        return <circle cx="24" cy="24" r="15" fill={`url(#${id})`} />;
      case "star":
        return (
          <polygon
            points="24,5 29,18 43,18 32,27 36,41 24,33 12,41 16,27 5,18 19,18"
            fill={`url(#${id})`}
            stroke="#fff3c4"
            strokeWidth="1"
          />
        );
      case "onyx":
        return (
          <g>
            <polygon points="24,6 40,16 40,32 24,42 8,32 8,16" fill="#140a10" stroke={c} strokeWidth="2.5" />
            <path d="M17 17 L31 31 M31 17 L17 31" stroke={c} strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case "emerald":
        return (
          <g>
            <polygon points="16,7 32,7 40,15 40,33 32,41 16,41 8,33 8,15" fill={`url(#${id})`} />
            <polygon points="19,13 29,13 34,18 34,30 29,35 19,35 14,30 14,18" fill="none" stroke="#ffffff66" />
          </g>
        );
      default:
        return (
          <g>
            <polygon points="6,18 14,8 34,8 42,18 24,42" fill={`url(#${id})`} />
            <path d="M6 18 H42 M14 8 L19 18 L24 42 L29 18 L34 8 M19 18 L24 8 L29 18" stroke="#ffffff88" fill="none" strokeWidth="1" />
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
          <stop offset="100%" stopColor={type === "pearl" ? "#d9c3a5" : "#000000"} stopOpacity={type === "pearl" ? 1 : 0.6} />
        </radialGradient>
      </defs>
      {body}
    </svg>
  );
}
