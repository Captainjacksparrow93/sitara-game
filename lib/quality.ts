/**
 * Device-aware graphics quality.
 * high   = full effects, sharp resolution
 * medium = glow kept, fewer particles, simpler gem shading
 * low    = no post-effects, no antialiasing, 1x resolution, lightest particles
 * The starting tier comes from the hardware; the live frame rate then moves it up or down,
 * and the last tier that held steady is remembered on this device for the next visit.
 */
export type Tier = "low" | "medium" | "high";
export const TIERS: Tier[] = ["low", "medium", "high"];
const KEY = "sitara.quality";

export const TIER_SETTINGS: Record<Tier, { maxDpr: number; stars: number; sparkles: number; bloom: boolean; vignette: boolean; antialias: boolean; richGems: boolean; envRes: number }> = {
  low: { maxDpr: 1, stars: 450, sparkles: 25, bloom: false, vignette: false, antialias: false, richGems: false, envRes: 64 },
  medium: { maxDpr: 1.25, stars: 800, sparkles: 55, bloom: true, vignette: false, antialias: false, richGems: false, envRes: 128 },
  high: { maxDpr: 1.75, stars: 1300, sparkles: 90, bloom: true, vignette: true, antialias: true, richGems: true, envRes: 256 },
};

function gpuName(): string {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return "none";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch {
    return "";
  }
}

/** Best guess before the first frame is drawn. */
export function initialTier(): Tier {
  const q = new URLSearchParams(window.location.search);
  if (q.has("lite") || q.get("quality") === "low") return "low";
  if (q.get("quality") === "medium") return "medium";
  if (q.get("quality") === "high") return "high";

  const gpu = gpuName().toLowerCase();
  // Software rendering (no GPU driver): only the lightest setting is playable.
  if (gpu === "none" || /swiftshader|llvmpipe|software|basic render|microsoft basic/.test(gpu)) return "low";

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 8;
  const mem = nav.deviceMemory ?? 8;
  let guess: Tier;
  if (cores <= 2 || mem <= 2) guess = "low";
  else if (cores <= 4 || mem <= 4) guess = "medium";
  else guess = "high";
  // Older integrated / budget mobile GPUs: cap at medium.
  if (guess === "high" && /intel.*(hd|uhd) graphics|mali-[gt]\d{1,2}\b|adreno.*\b[1-5]\d\d\b|powervr|videocore/.test(gpu)) guess = "medium";

  const saved = localStorage.getItem(KEY) as Tier | null;
  // A remembered tier can only lower the guess (it was measured on this very device).
  if (saved && TIERS.includes(saved) && TIERS.indexOf(saved) < TIERS.indexOf(guess)) return saved;
  return guess;
}

export function rememberTier(t: Tier) {
  try {
    localStorage.setItem(KEY, t);
  } catch {}
}

export const lowerTier = (t: Tier): Tier => TIERS[Math.max(0, TIERS.indexOf(t) - 1)];
export const higherTier = (t: Tier): Tier => TIERS[Math.min(TIERS.length - 1, TIERS.indexOf(t) + 1)];
