/** The Sitara by Vini logo, filled with an animated gold sheen (or plum on light cards). */
export function Brand({ size = "lg", tone = "gold" }: { size?: "lg" | "sm"; tone?: "gold" | "plum" }) {
  return <div className={`logo logo-${size} ${tone === "plum" ? "logo-plum" : ""}`} role="img" aria-label="Sitara by Vini" />;
}
