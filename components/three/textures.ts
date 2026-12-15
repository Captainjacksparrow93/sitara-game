import * as THREE from "three";

const cache: Record<string, THREE.Texture> = {};

function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  if (cache[key]) return cache[key];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache[key] = t;
  return t;
}

/** Soft round sprite so point particles render as glowing dots instead of squares. */
export function dotTexture() {
  return canvasTex("dot", 64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.85)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
}

/** Plum velvet backdrop with the gold silk swooshes from the Sitara by Vini banners. */
export function backdropTexture() {
  return canvasTex("backdrop", 1024, 1024, (g) => {
    const bg = g.createRadialGradient(512, 430, 40, 512, 512, 760);
    bg.addColorStop(0, "#8b3c80");
    bg.addColorStop(0.45, "#5a1c52");
    bg.addColorStop(1, "#250a24");
    g.fillStyle = bg;
    g.fillRect(0, 0, 1024, 1024);
    // Soft lilac sheen, like light across satin.
    const sheen = g.createLinearGradient(0, 0, 1024, 1024);
    sheen.addColorStop(0.2, "rgba(233,199,240,0)");
    sheen.addColorStop(0.42, "rgba(233,199,240,0.16)");
    sheen.addColorStop(0.6, "rgba(233,199,240,0)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, 1024, 1024);
    // Gold swooshes in two corners.
    g.lineCap = "round";
    const swoosh = (pts: number[], w: number, a: number) => {
      g.strokeStyle = `rgba(236,196,112,${a})`;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(pts[0], pts[1]);
      g.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]);
      g.stroke();
    };
    swoosh([-40, 380, 180, 260, 260, 120, 420, -40], 3, 0.75);
    swoosh([-40, 430, 210, 300, 300, 150, 470, -40], 1.5, 0.4);
    swoosh([1064, 640, 840, 760, 760, 900, 600, 1064], 3, 0.75);
    swoosh([1064, 590, 810, 720, 720, 870, 550, 1064], 1.5, 0.4);
  });
}

/** White skull pictogram – makes bombs unmistakable at a glance. */
export function skullTexture() {
  return canvasTex("skull", 128, 128, (g) => {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(64, 54, 34, 0, Math.PI * 2);
    g.fill();
    g.fillRect(44, 70, 40, 26);
    g.fillStyle = "#1a0a0a";
    g.beginPath();
    g.ellipse(50, 56, 10, 12, 0, 0, Math.PI * 2);
    g.ellipse(78, 56, 10, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(64, 68);
    g.lineTo(58, 80);
    g.lineTo(70, 80);
    g.fill();
    for (let i = 0; i < 4; i++) g.fillRect(48 + i * 9, 88, 3, 9);
  });
}
