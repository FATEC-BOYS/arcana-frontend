import { CanvasTexture, SRGBColorSpace } from "three";
import { PLANET_STROKES, SIGN_STROKES } from "./glyphs";

/** What is engraved on the watch. Angles grow against the clock from the right, like the zodiac. */
type Ctx = CanvasRenderingContext2D;
const GOLD = "#ffdf9c";
const rad = (deg: number) => (deg * Math.PI) / 180;

/** A square print whose centre is 0,0 and whose edge is `reach`. */
function print(size: number, reach: number, draw: (c: Ctx) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Canvas 2D is unavailable");
  c.translate(size / 2, size / 2);
  c.scale(size / 2 / reach, size / 2 / reach);
  draw(c);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
function ring(c: Ctx, r: number, width: number, color = GOLD) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.stroke();
}
/** Runs a drawing with the origin at a point of the dial. */
function at(c: Ctx, deg: number, r: number, draw: () => void, upright = false) {
  c.save();
  c.rotate(-rad(deg));
  c.translate(r, 0);
  c.rotate(upright ? rad(deg) : Math.PI / 2);
  draw();
  c.restore();
}
function spike(c: Ctx, long: number, short: number, waist = 0.16) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, k = i % 2 ? short * waist * 2 : i % 4 ? short : long;
    c.lineTo(Math.sin(a) * k, -Math.cos(a) * k);
  }
  c.closePath();
  c.fill();
}
function glyph(c: Ctx, stroke: string, size: number, color: string, weight = 1.7) {
  c.save();
  c.scale(size / 20, size / 20);
  c.strokeStyle = color;
  c.lineWidth = weight;
  c.lineCap = c.lineJoin = "round";
  c.stroke(new Path2D(stroke));
  c.restore();
}

/** The outer ring with the twelve signs. Without steel only the gold is left, to make it glow. */
export function zodiac(inner: number, outer: number, steel: boolean) {
  return print(2048, outer, (c) => {
    c.fillStyle = "#000";
    c.fillRect(-outer, -outer, outer * 2, outer * 2);
    if (steel) {
      c.fillStyle = "#2a0812";
      c.fillRect(-outer, -outer, outer * 2, outer * 2);
      // Brushed in rays: the light opens in fans as on a real dial.
      const fans = c.createConicGradient(0.5, 0, 0);
      const tones = ["#1c040b", "#6b1224", "#24060f", "#4a0d1c", "#17030a", "#8f1730", "#20050e", "#3d0a16"];
      [...tones, tones[0]].forEach((tone, i) => fans.addColorStop(i / tones.length, tone));
      c.fillStyle = fans;
      c.fillRect(-outer, -outer, outer * 2, outer * 2);
      for (let i = 0; i < 2600; i++) {
        const noise = Math.sin(i * 12.9898) * 43758.5453, t = noise - Math.floor(noise), a = i * 2.39996;
        c.strokeStyle = i % 2 ? `rgba(233,189,114,${t * 0.11})` : `rgba(0,2,10,${t * 0.3})`;
        c.lineWidth = 0.003;
        c.beginPath();
        c.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        c.lineTo(Math.cos(a + 0.01) * outer, Math.sin(a + 0.01) * outer);
        c.stroke();
      }
      const edge = c.createRadialGradient(0, 0, inner, 0, 0, outer);
      for (const [stop, shade] of [[0, "#000000cc"], [0.14, "#00000022"], [0.8, "#00000000"], [1, "#000000aa"]] as const) edge.addColorStop(stop, shade);
      c.fillStyle = edge;
      c.fillRect(-outer, -outer, outer * 2, outer * 2);
    }
    const middle = (inner + outer) / 2;
    for (const [r, w] of [[outer - 0.05, 0.016], [outer - 0.2, 0.008], [inner + 0.13, 0.008], [inner + 0.03, 0.02]]) ring(c, r, w);
    c.fillStyle = GOLD;
    for (let d = 0; d < 360; d += 2)
      at(c, d, outer - 0.125, () => {
        const main = d % 10 === 0;
        c.beginPath();
        c.arc(0, 0, main ? 0.022 : 0.009, 0, 7);
        c.fill();
      });
    SIGN_STROKES.forEach((stroke, i) => {
      at(c, i * 30 + 15, middle - 0.02, () => glyph(c, stroke, 0.37, GOLD, 2));
      at(c, i * 30, middle, () => {
        if (i % 3) {
          c.beginPath();
          c.moveTo(0, -0.24);
          c.lineTo(0.022, 0.1);
          c.lineTo(0, 0.24);
          c.lineTo(-0.022, 0.1);
          c.fill();
        } else spike(c, 0.36, 0.17);
      });
    });
  });
}
/** The well under the heart: night, thin circles and a lattice of arches and stars. */
export function well(reach: number) {
  return print(1024, reach, (c) => {
    const night = c.createRadialGradient(0, 0, 0, 0, 0, reach);
    night.addColorStop(0, "#4a0d1c");
    night.addColorStop(0.6, "#22050c");
    night.addColorStop(1, "#0d0206");
    c.fillStyle = night;
    c.fillRect(-reach, -reach, reach * 2, reach * 2);
    for (let i = 0; i < 260; i++) {
      const a = i * 2.39996, r = reach * Math.sqrt((i * 0.618) % 1);
      c.fillStyle = i % 5 ? "#e9bd7266" : "#ffe9b4cc";
      c.beginPath();
      c.arc(Math.cos(a) * r, Math.sin(a) * r, 0.004 + ((i * 7) % 5) * 0.002, 0, 7);
      c.fill();
    }
  });
}
export function lattice(reach: number) {
  return print(1024, reach, (c) => {
    for (const [r, w] of [[0.985, 0.012], [0.8, 0.02], [0.62, 0.008]]) ring(c, reach * r, w, "#e6bd6d");
    c.fillStyle = "#ffdf9c";
    c.strokeStyle = "#e6bd6d";
    for (let i = 0; i < 72; i++) at(c, i * 5, reach * 0.92, () => c.fillRect(-0.008, -0.035, 0.016, 0.07));
    for (let i = 0; i < 24; i++) {
      at(c, i * 15, reach * 0.8, () => spike(c, 0.13, 0.07));
      c.lineWidth = 0.01;
      c.beginPath();
      c.arc(Math.cos(rad(i * 15 + 7.5)) * reach * 0.71, -Math.sin(rad(i * 15 + 7.5)) * reach * 0.71, reach * 0.09, 0, 7);
      c.stroke();
    }
  });
}
/** The heart of the watch: every planet where it was, each one with a ray to its degree. */
export function heart(reach: number, planets: readonly { key: string; real: number; angle: number }[], start: number, glowing: boolean) {
  return print(1024, reach, (c) => {
    c.fillStyle = "#000";
    c.fillRect(-reach, -reach, reach * 2, reach * 2);
    if (!glowing) {
      const glass = c.createRadialGradient(-reach * 0.35, -reach * 0.4, 0, 0, 0, reach);
      glass.addColorStop(0, "#6b1224");
      glass.addColorStop(0.35, "#2a0812");
      glass.addColorStop(1, "#12030a");
      c.fillStyle = glass;
      c.fillRect(-reach, -reach, reach * 2, reach * 2);
    }
    const line = glowing ? "#8a6a35" : "#e2c384";
    for (const [r, w] of [[0.93, 0.01], [0.56, 0.008], [0.5, 0.004], [0.3, 0.012]]) ring(c, reach * r, w, line);
    for (let i = 0; i < 12; i++) at(c, start + i * 30, reach * 0.745, () => { c.fillStyle = line + "55"; c.fillRect(-0.003, -reach * 0.185, 0.006, reach * 0.37); });
    for (let i = 0; i < 60; i++) at(c, i * 6, reach * 0.53, () => { c.fillStyle = line; c.fillRect(-0.003, -0.02, 0.006, 0.04); });
    // A small cog in the middle.
    for (let i = 0; i < 20; i++) at(c, i * 18, reach * 0.33, () => { c.fillStyle = line; c.fillRect(-0.02, -0.025, 0.04, 0.05); });
    for (let i = 0; i < 8; i++) at(c, i * 45, reach * 0.15, () => { c.fillStyle = line; c.fillRect(-0.004, -reach * 0.15, 0.008, reach * 0.3); });
    for (const p of planets) {
      at(c, start + p.angle, reach * 0.745, () => glyph(c, PLANET_STROKES[p.key].stroke, 0.235, glowing ? "#ffd98a" : "#fff0c8", 1.9), true);
      at(c, start + p.real, reach * 0.93, () => { c.fillStyle = GOLD; spike(c, 0.07, 0.035); });
    }
  });
}
/** Words written along a circle, standing on the radius `r`. */
export function band(words: readonly string[], reach: number, r: number) {
  return print(2048, reach, (c) => {
    const text = words.map((word) => word.toUpperCase()).join("  ✦  ") + "  ✦  ", size = 0.24;
    c.font = `700 ${size}px Cinzel`;
    c.textAlign = "center";
    c.fillStyle = "#ffe0a0";
    // The gaps are stretched until the words close the circle.
    const widths = [...text].map((letter) => c.measureText(letter).width), all = widths.reduce((a, b) => a + b, 0);
    let along = 0;
    [...text].forEach((letter, i) => {
      at(c, -((along + widths[i] / 2) / all) * 360, r, () => c.fillText(letter, 0, 0));
      along += widths[i];
    });
  });
}
/** The shine of the glass over a medal, with the sign of its planet. */
export function lens(key: string) {
  return print(256, 1, (c) => {
    const edge = c.createRadialGradient(0, 0, 0.55, 0, 0, 1);
    edge.addColorStop(0, "#0a060400");
    edge.addColorStop(1, "#0a0604b0");
    c.fillStyle = edge;
    c.fillRect(-1, -1, 2, 2);
    const shine = c.createLinearGradient(-0.7, -0.9, 0.2, 0.3);
    shine.addColorStop(0, "#ffffff4d");
    shine.addColorStop(0.5, "#ffffff10");
    shine.addColorStop(0.51, "#ffffff00");
    c.fillStyle = shine;
    c.fillRect(-1, -1, 2, 2);
    c.shadowColor = "#000";
    c.shadowBlur = 8;
    c.translate(0.02, 0.62);
    glyph(c, PLANET_STROKES[key].stroke, 0.44, "#fff0c8", 2.2);
  });
}
/** A soft light, or a star with long points. */
export function glow(star: boolean) {
  return print(256, 1, (c) => {
    const light = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, star ? "#ffffff" : "#ffffffcc");
    light.addColorStop(star ? 0.08 : 0.3, star ? "#ffe9b455" : "#ffffff44");
    light.addColorStop(star ? 0.4 : 1, "#ffffff00");
    c.fillStyle = light;
    c.fillRect(-1, -1, 2, 2);
    if (!star) return;
    c.fillStyle = "#fffdf2";
    spike(c, 0.98, 0.98, 0.03);
  });
}
