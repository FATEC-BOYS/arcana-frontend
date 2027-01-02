import { CanvasTexture, SRGBColorSpace } from "three";
import { numeralOf } from "../cards/card-ranks";
import { figureOf } from "../nameless/figure";
import { frameAt, Kind, PAGE, Spot, stampGrid } from "./measures";

/** Draws the printed things of the diary. Every name, number and date comes from who calls. */
type Ctx = CanvasRenderingContext2D;
const DPU = 210;
const INK = "#3b1a16", WINE = "#7c1226", GOLD = "#a87a35", CREAM = "#fbeeda";
const TITLE = '"Cinzel Decorative"', CAPS = "Cinzel", TEXT = '"Cormorant Garamond"', HAND = '"Petit Formal Script"';

export async function picture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
export const fonts = () =>
  Promise.all([TITLE, CAPS, TEXT, HAND].map((f) => document.fonts.load(`${f === HAND ? 400 : f === TEXT ? 600 : 700} 40px ${f}`)));

/** Repeatable noise, so a paper keeps the same torn edge when it is drawn again. */
function dice(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
function texture(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * DPU);
  canvas.height = Math.round(h * DPU);
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Canvas 2D is unavailable");
  c.scale(DPU, DPU);
  draw(c, w, h);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
function fillPaper(c: Ctx, paper: CanvasImageSource, w: number, h: number, tint?: string) {
  c.save();
  c.clip();
  for (let x = 0; x < w; x += 4) for (let y = 0; y < h; y += 4) c.drawImage(paper, x, y, 4, 4);
  if (tint) {
    c.globalCompositeOperation = "multiply";
    c.fillStyle = tint;
    c.fillRect(0, 0, w, h);
  }
  c.restore();
}
/** A hand-torn rectangle. */
function torn(c: Ctx, w: number, h: number, depth: number, seed: number) {
  const r = dice(seed), step = 0.07;
  const edge = (n: number, at: (t: number, d: number) => [number, number]) => {
    let d = depth / 2;
    for (let i = 0; i < n; i++) {
      d = Math.min(depth, Math.max(0, d + (r() - 0.5) * depth * 0.9));
      c.lineTo(...at(i / n, d));
    }
  };
  c.beginPath();
  edge(w / step, (t, d) => [t * w, d]);
  edge(h / step, (t, d) => [w - d, t * h]);
  edge(w / step, (t, d) => [w - t * w, h - d]);
  edge(h / step, (t, d) => [d, h - t * h]);
  c.closePath();
}
/** The edge of a stamp or of a ticket: half circles bitten out of a rectangle. */
function bitten(c: Ctx, w: number, h: number, bite: number, sides: "all" | "ends") {
  const p = (along: number) => Math.max(2, Math.round(along / (bite * 3.1)));
  c.beginPath();
  c.moveTo(0, 0);
  const row = (n: number, len: number, at: (t: number) => [number, number], from: number) => {
    for (let i = 0; i < n; i++) c.arc(...at(((i + 0.5) / n) * len), bite, from, from + Math.PI, true);
  };
  if (sides === "all") row(p(w), w, (t) => [t, 0], Math.PI);
  c.lineTo(w, 0);
  row(p(h), h, (t) => [w, t], -Math.PI / 2);
  c.lineTo(w, h);
  if (sides === "all") row(p(w), w, (t) => [w - t, h], 0);
  c.lineTo(0, h);
  row(p(h), h, (t) => [0, h - t], Math.PI / 2);
  c.closePath();
}
function write(c: Ctx, text: string, x: number, y: number, size: number, font: string, color: string, max = Infinity, weight = 700) {
  c.font = `${weight} ${size}px ${font}`;
  const width = c.measureText(text).width;
  if (width > max) c.font = `${weight} ${(size * max) / width}px ${font}`;
  c.fillStyle = color;
  c.fillText(text, x, y);
  // The handwriting is thin: a little more ink keeps it readable from afar.
  if (font === HAND) {
    c.strokeStyle = color;
    c.lineWidth = size * 0.014;
    c.strokeText(text, x, y);
  }
}
function cover(c: Ctx, image: HTMLImageElement, x: number, y: number, w: number, h: number, fx = 0.5, fy = 0.5) {
  const k = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / k, sh = h / k;
  c.drawImage(image, (image.naturalWidth - sw) * fx, (image.naturalHeight - sh) * fy, sw, sh, x, y, w, h);
}
/** Double line with a small curl in each corner. */
function border(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.strokeStyle = color;
  c.lineWidth = 0.022;
  c.strokeRect(x, y, w, h);
  c.lineWidth = 0.009;
  c.strokeRect(x + 0.07, y + 0.07, w - 0.14, h - 0.14);
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    c.save();
    c.translate(sx > 0 ? x : x + w, sy > 0 ? y : y + h);
    c.scale(sx, sy);
    c.lineWidth = 0.02;
    c.beginPath();
    c.moveTo(0.07, 0.62);
    c.bezierCurveTo(0.1, 0.3, 0.3, 0.1, 0.62, 0.07);
    c.moveTo(0.07, 0.42);
    c.bezierCurveTo(0.34, 0.42, 0.42, 0.2, 0.27, 0.19);
    c.bezierCurveTo(0.18, 0.19, 0.2, 0.31, 0.28, 0.27);
    c.moveTo(0.42, 0.07);
    c.bezierCurveTo(0.42, 0.34, 0.2, 0.42, 0.19, 0.27);
    c.stroke();
    c.restore();
  }
}
/** Double line that steps around the corners, for pages written up to the margin. */
function quietBorder(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.strokeStyle = color;
  for (const [gap, step, width] of [[0, 0.17, 0.02], [0.06, 0.17, 0.009]]) {
    const l = x + gap, t = y + gap, right = x + w - gap, b = y + h - gap;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(l + step, t);
    c.lineTo(right - step, t);
    c.arc(right, t, step, Math.PI, Math.PI / 2, true);
    c.lineTo(right, b - step);
    c.arc(right, b, step, -Math.PI / 2, Math.PI, true);
    c.lineTo(l + step, b);
    c.arc(l, b, step, 0, -Math.PI / 2, true);
    c.lineTo(l, t + step);
    c.arc(l, t, step, Math.PI / 2, 0, true);
    c.stroke();
  }
}
/** The wheel of the arcana, printed very lightly behind things. */
function wheel(c: Ctx, x: number, y: number, r: number, color: string, marks: number) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = color;
  c.lineWidth = 0.012;
  for (const k of [1, 0.94, 0.72, 0.3]) {
    c.beginPath();
    c.arc(0, 0, r * k, 0, 7);
    c.stroke();
  }
  for (let i = 0; i < marks; i++) {
    c.rotate((Math.PI * 2) / marks);
    c.beginPath();
    c.moveTo(0, -r * (i % 2 ? 0.94 : 1.07));
    c.lineTo(r * 0.045, -r * 0.72);
    c.lineTo(-r * 0.045, -r * 0.72);
    c.closePath();
    c.stroke();
  }
  c.restore();
}
const gutter = (c: Ctx, w: number, h: number, left: boolean) => {
  const g = c.createLinearGradient(left ? w : 0, 0, left ? w - 0.9 : 0.9, 0);
  g.addColorStop(0, "#3a170bb0");
  g.addColorStop(0.35, "#5a2f1a40");
  g.addColorStop(1, "#5a2f1a00");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const age = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.72);
  age.addColorStop(0, "#8a5a2a00");
  age.addColorStop(1, "#8a5a2a66");
  c.fillStyle = age;
  c.fillRect(0, 0, w, h);
};

export function titlePage(paper: CanvasImageSource, title: string, subtitle: string) {
  return texture(PAGE.w, PAGE.h, (c, w, h) => {
    c.beginPath();
    c.rect(0, 0, w, h);
    fillPaper(c, paper, w, h);
    wheel(c, w * 0.52, h * 0.52, 2.75, "#a87a3540", 22);
    gutter(c, w, h, true);
    border(c, 0.2, 0.2, w - 0.5, h - 0.4, "#a87a35cc");
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    write(c, title, 0.58, 0.78, 0.46, TITLE, WINE);
    c.font = `600 italic 0.23px ${TEXT}`;
    c.fillStyle = INK;
    // Beside the title: under it the photograph would cover the words.
    c.textAlign = "right";
    c.fillText(subtitle, w - 0.6, 0.78);
  });
}
/** The sheet for the stamps, with an empty place for every arcana. */
export function stampPage(paper: CanvasImageSource, cards: readonly { id: string }[], sheet: Spot, kind: Kind) {
  return texture(PAGE.w, PAGE.h, (c, w, h) => {
    c.beginPath();
    c.rect(0, 0, w, h);
    fillPaper(c, paper, w, h);
    gutter(c, w, h, false);
    border(c, 0.3, 0.2, w - 0.5, h - 0.4, "#a87a35cc");
    if (!cards.length) return;
    c.translate(sheet.x - sheet.w / 2, h / 2 - sheet.y - sheet.h / 2);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const grid = stampGrid(cards.length, kind), gap = 0.05;
    cards.forEach(({ id }, i) => {
      const at = grid.stamps[i];
      const x = at.x * sheet.w + gap, y = at.y * sheet.h + gap, sw = at.w * sheet.w - gap * 2, sh = at.h * sheet.h - gap * 2;
      c.fillStyle = "#7a4a2118";
      c.fillRect(x, y, sw, sh);
      c.strokeStyle = "#7a4a2199";
      c.lineWidth = 0.011;
      c.setLineDash([0.045, 0.035]);
      c.strokeRect(x, y, sw, sh);
      c.setLineDash([]);
      write(c, numeralOf(id), x + sw / 2, y + sh / 2, 0.19, CAPS, "#7a4a21b0", sw * 0.8);
    });
  });
}

/** A found arcana as a used postage stamp, with the night on the postmark. */
export function stamp(paper: CanvasImageSource, art: HTMLImageElement, id: string, night: string, w: number, h: number) {
  return texture(w * 1.5, h * 1.5, (c, sw, sh) => {
    bitten(c, sw, sh, 0.034, "all");
    fillPaper(c, paper, sw, sh, "#fff6e4");
    const m = 0.085;
    c.save();
    c.beginPath();
    c.rect(m, m, sw - m * 2, sh - m * 2);
    c.clip();
    c.filter = "brightness(1.5) saturate(1.15)";
    // Close on the figure: at this size the whole card would be only shadow.
    cover(c, art, -sw * 0.2, -sh * 0.16, sw * 1.4, sh * 1.4, 0.5, 0.35);
    c.restore();
    const dark = c.createLinearGradient(0, sh * 0.62, 0, sh - m);
    dark.addColorStop(0, "#12030a00");
    dark.addColorStop(1, "#12030ae0");
    c.fillStyle = dark;
    c.fillRect(m, sh * 0.6, sw - m * 2, sh * 0.4 - m);
    c.strokeStyle = "#e9bd72";
    c.lineWidth = 0.014;
    c.strokeRect(m + 0.025, m + 0.025, sw - m * 2 - 0.05, sh - m * 2 - 0.05);
    c.textAlign = "center";
    c.textBaseline = "middle";
    write(c, numeralOf(id), sw / 2, sh - m - 0.15, 0.2, CAPS, "#ffe6b0");
    if (!night) return;
    const [, month, day] = night.split("-");
    c.save();
    c.translate(sw * 0.76, sh * 0.2);
    c.rotate(-0.3);
    c.strokeStyle = "#fbeedacc";
    for (const r of [0.21, 0.17]) {
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.stroke();
    }
    write(c, `${day}.${month}`, 0, 0.01, 0.12, CAPS, "#fbeedae6", 0.28);
    c.restore();
  });
}
/** The main step of a screen. */
export const ticket = gilded;
function star(c: Ctx, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, k = i % 2 ? r * 0.2 : r;
    c.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k);
  }
  c.fill();
}
/** Breaks a short text in two when it does not fit, at the space closest to the middle. */
function inLines(c: Ctx, text: string, most: 1 | 2, size: number, room: number) {
  c.font = `700 ${size}px ${CAPS}`;
  const spaces = [...text.matchAll(/ /g)].map((x) => x.index);
  if (most === 1 || !spaces.length || c.measureText(text).width <= room) return [text];
  const at = spaces.reduce((best, x) => (Math.abs(x - text.length / 2) < Math.abs(best - text.length / 2) ? x : best));
  return [text.slice(0, at), text.slice(at + 1)];
}
/** A perforated label with a name: who receives the person, or the place of a card. */
export function label(paper: CanvasImageSource, name: string, { w, h }: Spot, swap = false) {
  return texture(w, h, (c) => {
    bitten(c, w, h, 0.036, "all");
    fillPaper(c, paper, w, h);
    c.strokeStyle = GOLD;
    c.lineWidth = 0.014;
    c.strokeRect(0.1, 0.1, w - 0.2, h - 0.2);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const size = swap ? 0.22 : w > 2.6 ? 0.24 : 0.19, room = w - (swap ? 1 : 0.5), lines = inLines(c, name, swap ? 1 : 2, size, room);
    lines.forEach((line, i) => write(c, line, w / 2 - (swap ? 0.16 : 0), h / 2 + (swap ? -0.075 : 0.01) + (i - (lines.length - 1) / 2) * size * 1.12, size, CAPS, WINE, room));
    if (swap) { c.font = `600 italic 0.165px ${TEXT}`; c.fillStyle = INK; c.fillText("toque para trocar", w / 2 - 0.16, h / 2 + 0.115); }
    if (!swap) return;
    // Two arrows in a circle: this label can be touched to change who receives.
    c.translate(w - 0.34, h / 2);
    c.strokeStyle = c.fillStyle = GOLD;
    c.lineWidth = 0.026;
    for (let i = 0; i < 2; i++) {
      c.rotate(Math.PI);
      c.beginPath();
      c.arc(0, 0, 0.115, 0.35, Math.PI - 0.15);
      c.stroke();
      c.beginPath();
      c.moveTo(-0.185, 0.03);
      c.lineTo(-0.045, 0.03);
      c.lineTo(-0.115, -0.07);
      c.fill();
    }
  });
}
/** The torn letter where the host writes. */
export function letter(paper: CanvasImageSource, { w, h }: Spot) {
  return texture(w, h, (c) => {
    torn(c, w, h, 0.06, 77);
    fillPaper(c, paper, w, h, "#fffaf0");
    c.fillStyle = "#ffffff55";
    c.fill();
    wheel(c, w - 0.75, h - 0.6, 0.95, "#a87a3526", 22);
    c.strokeStyle = "#a87a3588";
    c.lineWidth = 0.012;
    c.strokeRect(0.16, 0.16, w - 0.32, h - 0.32);
  });
}
/** The scene printed on the photograph behind the host. */
export function photo(paper: CanvasImageSource, scene: HTMLImageElement, { w, h }: Spot) {
  return texture(w, h, (c) => {
    torn(c, w, h, 0.03, 31);
    fillPaper(c, paper, w, h, "#fffdf6");
    c.fillStyle = "#ffffff88";
    c.fill();
    const m = 0.15;
    cover(c, scene, m, m, w - m * 2, h - m * 2, 0.47, 0.3);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0a102a22");
    g.addColorStop(1, "#14040aa0");
    c.fillStyle = g;
    c.fillRect(m, m, w - m * 2, h - m * 2);
  });
}
export interface Frame { name: string; image: HTMLImageElement; fx: number; fy: number }
export function film(frames: readonly Frame[], slots: number, spot: Spot, lit: boolean) {
  const { w, h } = spot, down = h > w;
  return texture(w, h, (c) => {
    if (!lit) {
      c.fillStyle = "#17110f";
      c.fillRect(0, 0, w, h);
      const shine = c.createLinearGradient(0, 0, w, h);
      shine.addColorStop(0.2, "#ffffff00");
      shine.addColorStop(0.45, "#ffffff1f");
      shine.addColorStop(0.6, "#ffffff00");
      c.fillStyle = shine;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "destination-out";
      c.fillStyle = "#000";
      const along = down ? h : w, n = Math.round(along / 0.24), a = down ? 0.12 : 0.1;
      for (let i = 0; i < n; i++)
        for (const side of [0.07, (down ? w : h) - 0.07 - a]) {
          const t = ((i + 0.5) / n) * along - 0.07;
          c.beginPath();
          c.roundRect(...(down ? [side, t] : [t, side]) as [number, number], down ? a : 0.13, down ? 0.14 : a, 0.025);
          c.fill();
        }
      c.globalCompositeOperation = "source-over";
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    frames.forEach((f, i) => {
      const at = frameAt(i, slots, spot);
      c.save();
      c.beginPath();
      c.rect(at.x, at.y, at.w, at.h);
      c.clip();
      c.filter = lit ? "brightness(1.25)" : "saturate(.85)";
      cover(c, f.image, at.x, at.y, at.w, at.h, f.fx, f.fy);
      c.filter = "none";
      // The name is on a plate of enamel, like the other buttons of the table.
      const plate = down ? 0.4 : 0.34, top = at.y + at.h - plate;
      const g = c.createLinearGradient(0, top, 0, at.y + at.h);
      (lit ? ["#ffae3d", "#ee6a1c", "#d9430f"] : ["#9c2339", "#7c1226", "#560a18"]).forEach((tone, k) => g.addColorStop(k / 2, tone));
      c.fillStyle = g;
      c.fillRect(at.x, top, at.w, plate);
      write(c, f.name, at.x + at.w / 2, top + plate / 2 + 0.01, down ? 0.2 : 0.18, CAPS, lit ? "#ffffff" : "#ffe6b0", at.w - 0.16);
      c.fillStyle = "#e9bd72";
      c.fillRect(at.x, top, at.w, 0.016);
      c.restore();
      c.strokeStyle = lit ? "#ffe6b0" : "#d9a95c";
      c.lineWidth = lit ? 0.045 : 0.026;
      c.strokeRect(at.x + c.lineWidth / 2, at.y + c.lineWidth / 2, at.w - c.lineWidth, at.h - c.lineWidth);
    });
  });
}
/** Plain coloured paper with a gold line, for the pile under the book. */
export function card(paper: CanvasImageSource, w: number, h: number, tint: string, line: string) {
  return texture(w, h, (c) => {
    torn(c, w, h, 0.03, Math.round(w * 991));
    fillPaper(c, paper, w, h, tint);
    border(c, 0.14, 0.14, w - 0.28, h - 0.28, line);
  });
}
/** The last stamp, for the card that has no name. */
export function starStamp(paper: CanvasImageSource, w: number, h: number) {
  return texture(w, h, (c) => {
    bitten(c, w, h, 0.028, "all");
    fillPaper(c, paper, w, h, "#25335c");
    c.strokeStyle = "#e9bd72";
    c.lineWidth = 0.016;
    c.strokeRect(0.07, 0.07, w - 0.14, h - 0.14);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(w / 2, h / 2, h * (0.2 + i * 0.07), 0, 7);
      c.stroke();
      c.lineWidth = 0.006;
    }
    star(c, w / 2, h / 2, h * 0.34, "#ffe6b0");
  });
}
export function tape(color: string) {
  return texture(1, 0.3, (c, w, h) => {
    torn(c, w, h, 0.025, 7);
    c.save();
    c.clip();
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? color : "#fff3d8";
      c.globalAlpha = i % 2 ? 0.86 : 0.6;
      c.fillRect((i * w) / 12, 0, w / 12 + 0.002, h);
    }
    c.restore();
  });
}
/** What is stamped in gold on the leather outside. */
export function gilding(title: string, arcana: number) {
  return texture(PAGE.w, PAGE.h, (c, w, h) => {
    border(c, 0.35, 0.35, w - 0.7, h - 0.7, "#e9bd72");
    border(c, 0.5, 0.5, w - 1, h - 1, "#e9bd72");
    wheel(c, w / 2, h * 0.56, 1.5, "#e9bd72", arcana);
    c.textAlign = "center";
    c.textBaseline = "middle";
    write(c, title, w / 2, 1.45, 0.78, TITLE, "#f6d492");
  });
}
/** The nameless card: the rosette of the nights so far and, when it has one, the name of the person. */
export function nameless(paper: CanvasImageSource, frame: HTMLImageElement, path: readonly { card_id: string }[], total: number, person: string) {
  return texture(2.1, 3.94, (c, w, h) => {
    const x = w * 0.115, y = h * 0.108, iw = w * 0.77, ih = h * 0.795;
    c.beginPath();
    c.rect(x, y, iw, ih);
    fillPaper(c, paper, w, h, "#fffdf6");
    const light = c.createRadialGradient(w / 2, h * 0.46, 0.1, w / 2, h / 2, h * 0.45);
    light.addColorStop(0, "#fffdf0e6");
    light.addColorStop(0.6, "#fff2cf80");
    light.addColorStop(1, "#c98d4a80");
    c.fillStyle = light;
    c.fillRect(x, y, iw, ih);
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (total) {
      const { petals, web, thread, rings } = figureOf(path, total);
      const line = (d: string, width: number, tint: string) => {
        c.lineWidth = width;
        c.strokeStyle = tint;
        c.stroke(new Path2D(d));
      };
      c.save();
      c.translate(w / 2, h * (person ? 0.43 : 0.5));
      c.scale(0.0081, 0.0081);
      const glow = c.createRadialGradient(0, 0, 10, 0, 0, 100);
      glow.addColorStop(0, "#fff8dc");
      glow.addColorStop(1, "#fff3cf00");
      c.fillStyle = glow;
      c.fillRect(-100, -100, 200, 200);
      for (const r of rings) line(`M${r} 0A${r} ${r} 0 1 1 ${r} -.01Z`, 0.8, GOLD);
      for (const d of web) line(d, 0.7, "#a87a35b0");
      for (const p of petals) {
        const shape = new Path2D(p.shape), tint = c.createRadialGradient(0, 0, 50, 0, 0, 88);
        tint.addColorStop(0, p.found ? "#5a0c1c" : "#c9975aa0");
        tint.addColorStop(1, p.found ? "#c22a42" : "#f0d6a070");
        c.fillStyle = tint;
        c.fill(shape);
        line(p.shape, 1.1, p.found ? "#e2b467" : "#966425");
        line(p.vein, 0.5, p.found ? "#e9bd72" : "#a87a3566");
      }
      for (const d of thread) line(d, 1.6, WINE);
      c.fillStyle = WINE;
      for (const { found, bead } of petals) {
        if (!found) continue;
        c.beginPath();
        c.arc(bead.x, bead.y, 2.6, 0, 7);
        c.fill();
      }
      c.restore();
      star(c, w / 2, h * (person ? 0.43 : 0.5), 0.15, "#b3782c");
      // A thin rule and a star close the card above and below.
      for (const up of person ? [0.19] : [0.235, 0.765]) {
        star(c, w / 2, h * up, 0.075, GOLD);
        c.fillStyle = GOLD;
        for (const side of [-1, 1]) c.fillRect(w / 2 + (side > 0 ? 0.13 : -0.48), h * up - 0.005, 0.35, 0.01);
      }
    }
    if (person) write(c, person, w / 2, h * 0.75, 0.42, HAND, WINE, iw * 0.66, 400);
    c.drawImage(frame, 0, 0, w, h);
  });
}
/** The light around a card that stands in front of the others. */
export function halo() {
  return texture(2, 3, (c) => {
    c.setTransform(c.getTransform().scale(2, 3));
    const g = c.createRadialGradient(0.5, 0.5, 0.1, 0.5, 0.5, 0.5);
    g.addColorStop(0, "#ffcf86c0");
    g.addColorStop(0.55, "#d98a3a40");
    g.addColorStop(1, "#d98a3a00");
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 1);
  });
}
/** A band of light that leans, to cross a card from one side to the other. */
export function gleam() {
  return texture(2, 3.6, (c) => {
    const g = c.createLinearGradient(0.35, 1.5, 1.65, 2.1);
    g.addColorStop(0, "#fff1cc00");
    g.addColorStop(0.42, "#fff1cc48");
    g.addColorStop(0.5, "#fff4d890");
    g.addColorStop(0.58, "#fff1cc48");
    g.addColorStop(1, "#fff1cc00");
    c.fillStyle = g;
    c.fillRect(0, 0, 2, 3.6);
    // It fades before both ends of the card, whose frame is not straight.
    c.globalCompositeOperation = "destination-in";
    const ends = c.createLinearGradient(0, 0, 0, 3.6);
    ends.addColorStop(0, "#0000");
    ends.addColorStop(0.16, "#000");
    ends.addColorStop(0.84, "#000");
    ends.addColorStop(1, "#0000");
    c.fillStyle = ends;
    c.fillRect(0, 0, 2, 3.6);
  });
}
export function glint() {
  return texture(1, 1, (c) => {
    const g = c.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
    g.addColorStop(0, "#fff6d8");
    g.addColorStop(0.12, "#ffe09a99");
    g.addColorStop(0.5, "#ffc86a18");
    g.addColorStop(1, "#ffc86a00");
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 1);
    star(c, 0.5, 0.5, 0.48, "#fff6d8d0");
  });
}
export function beam() {
  return texture(2, 2, (c, w, h) => {
    const r = dice(5);
    c.filter = "blur(14px)";
    for (let i = 0; i < 6; i++) {
      const x = 0.25 + r() * 0.9, s = 0.05 + r() * 0.16;
      const g = c.createLinearGradient(x, 0, x + 0.3, h);
      g.addColorStop(0, "#ffd998b0");
      g.addColorStop(0.85, "#ffd99800");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - s * 0.4, 0);
      c.lineTo(x + s * 0.4, 0);
      c.lineTo(x + 0.35 + s * 2, h);
      c.lineTo(x + 0.35 - s, h);
      c.fill();
    }
    c.filter = "none";
    c.globalCompositeOperation = "destination-in";
    const side = c.createLinearGradient(0, 0, w, 0);
    side.addColorStop(0, "#0000");
    side.addColorStop(0.3, "#000");
    side.addColorStop(0.7, "#000");
    side.addColorStop(1, "#0000");
    c.fillStyle = side;
    c.fillRect(0, 0, w, h);
  });
}
/** A page of the diary: one side keeps the cards, the other has lines to write on from `lines` down. */
export function diaryPage(paper: CanvasImageSource, left: boolean, lines?: Spot) {
  return texture(PAGE.w, PAGE.h, (c, w, h) => {
    c.beginPath();
    c.rect(0, 0, w, h);
    fillPaper(c, paper, w, h);
    if (!lines) wheel(c, w / 2, h * 0.55, 2.3, "#a87a3530", 22);
    gutter(c, w, h, left);
    quietBorder(c, left ? 0.2 : 0.3, 0.2, w - 0.5, h - 0.4, "#a87a35cc");
    if (!lines) return;
    const x = lines.x + (left ? w / 2 : -w / 2) + w / 2 - lines.w / 2, y = h / 2 - lines.y - lines.h / 2;
    c.fillStyle = "#7c122650";
    for (let k = LINE; k < lines.h + 0.01; k += LINE) c.fillRect(x, y + k, lines.w, 0.012);
  });
}
/** Distance between two written lines; the text of the page uses the same one. */
export const LINE = 0.38;
/** A coloured divider that sticks out of the book. */
export function tab(paper: CanvasImageSource, name: string, { w, h }: Spot, active: boolean) {
  return texture(w, h, (c) => {
    c.beginPath();
    c.roundRect(0, 0, w, h, 0.09);
    fillPaper(c, paper, w, h, active ? "#b01f2e" : "#c9a06a");
    c.strokeStyle = active ? "#f3cf9a" : "#7a4a2199";
    c.lineWidth = 0.012;
    c.strokeRect(0.06, 0.06, w - 0.12, h - 0.12);
    c.textAlign = "center";
    c.textBaseline = "middle";
    write(c, name, w / 2, h / 2 + 0.01, 0.2, CAPS, active ? CREAM : "#4a2113", w - 0.2);
  });
}
/** A button of glowing enamel inside a loose gold frame; the one not chosen is left unlit. */
export function gilded(_: CanvasImageSource, name: string, { w, h }: Spot, active: boolean) {
  return texture(w, h, (c) => {
    const line = "#ffefc4", mid = h / 2;
    const glow = c.createLinearGradient(0, h * 0.16, 0, h * 0.84);
    (active ? ["#ffae3d", "#f4731c", "#e04a12", "#ff9a34"] : ["#7d6142", "#8f6d45", "#73552f", "#9a7748"]).forEach((tone, i) => glow.addColorStop([0, 0.35, 0.8, 1][i], tone));
    c.fillStyle = glow;
    c.fillRect(0.28, h * 0.17, w - 0.56, h * 0.66);
    c.save();
    c.beginPath();
    c.rect(0.28, h * 0.17, w - 0.56, h * 0.66);
    c.clip();
    wheel(c, w * 0.5, mid, h * 0.62, active ? "#ffe0a038" : "#ffe0a022", 22);
    for (const [x, r] of [[w * 0.2, h * 0.55], [w * 0.82, h * 0.7]]) {
      const light = c.createRadialGradient(x, h * 0.2, 0, x, h * 0.2, r);
      light.addColorStop(0, active ? "#fff2b0cc" : "#ffe6b044");
      light.addColorStop(1, "#fff2b000");
      c.fillStyle = light;
      c.fillRect(0, 0, w, h);
    }
    c.restore();
    // The frame: straight lines, a step and an arch that closes in a point.
    c.strokeStyle = line;
    c.lineWidth = 0.028;
    c.lineJoin = "miter";
    c.beginPath();
    const side = (x: (v: number) => number, down: 1 | -1) => {
      const y = (v: number) => (down > 0 ? v : h - v);
      c.lineTo(x(0.38), y(0.05));
      c.lineTo(x(0.38), y(0.15));
      c.quadraticCurveTo(x(0.13), y(h * 0.27), x(0.12), y(mid));
      c.quadraticCurveTo(x(0.13), y(h * 0.73), x(0.38), y(h - 0.15));
      c.lineTo(x(0.38), y(h - 0.05));
    };
    side((v) => v, 1);
    side((v) => w - v, -1);
    c.closePath();
    c.stroke();
    for (const way of [1, -1]) {
      const x = (v: number) => (way > 0 ? v : w - v);
      c.beginPath();
      c.moveTo(x(0.03), mid - 0.11);
      c.lineTo(x(0.25), mid);
      c.lineTo(x(0.03), mid + 0.11);
      c.closePath();
      c.stroke();
      star(c, x(0.36), mid, 0.045, line);
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.shadowColor = active ? "#8a2506" : "#2e1c0c";
    c.shadowBlur = DPU * 0.04;
    c.shadowOffsetY = DPU * 0.012;
    write(c, name, w / 2, mid + 0.01, h * 0.35, CAPS, active ? "#ffffff" : "#f4e6cb", w - 1.1);
    c.shadowColor = "#0000";
    if (active) star(c, w * 0.24, 0.07, 0.13, "#fffbe8");
  });
}
/** The corner of a page that can be turned. */
export function corner(paper: CanvasImageSource, { w, h }: Spot, forward: boolean) {
  return texture(w, h, (c) => {
    if (!forward) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    c.beginPath();
    c.moveTo(w, 0);
    c.quadraticCurveTo(w * 0.72, h * 0.72, 0, h);
    c.lineTo(w, h);
    c.closePath();
    fillPaper(c, paper, w, h, "#a81f30");
    c.strokeStyle = "#f3cf9a";
    c.lineWidth = 0.05;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(w * 0.72, h * 0.6);
    c.lineTo(w * 0.87, h * 0.75);
    c.lineTo(w * 0.72, h * 0.9);
    c.stroke();
  });
}

/** A closed envelope, addressed by hand; the seal is laid over it. */
export function envelope(paper: CanvasImageSource, { w, h }: Spot, to: string) {
  return texture(w, h, (c) => {
    torn(c, w, h, 0.02, 53);
    fillPaper(c, paper, w, h, "#f3dfbd");
    border(c, 0.16, 0.16, w - 0.32, h - 0.32, "#a87a3599");
    const fold = (points: [number, number][], shade: string) => {
      c.beginPath();
      points.forEach(([x, y]) => c.lineTo(x * w, y * h));
      c.closePath();
      c.save();
      c.shadowColor = "#3a170b70";
      c.shadowBlur = 18;
      c.shadowOffsetY = 5;
      c.fillStyle = shade;
      c.fill();
      c.restore();
      fillPaper(c, paper, w, h, shade);
      c.strokeStyle = "#a87a35b0";
      c.lineWidth = 0.014;
      c.stroke();
    };
    fold([[0.01, 0.99], [0.44, 0.44], [0.56, 0.44], [0.99, 0.99]], "#efd8b2");
    fold([[0.01, 0.01], [0.46, 0.56], [0.54, 0.56], [0.99, 0.01]], "#f8e8ca");
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (to) write(c, to, w / 2, h * 0.85, 0.46, HAND, WINE, w * 0.6, 400);
  });
}
