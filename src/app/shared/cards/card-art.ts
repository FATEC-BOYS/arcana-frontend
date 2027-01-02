import { numeralOf, pipsOf } from "./card-ranks";

export const cardBack = "images/ui/card-back.webp";
const FRAME = "images/ui/card-front.webp";
/** Measures of the card, in units of SCALE pixels of the illustrated frame. */
const W = 288, H = 540, SCALE = 2, CENTER = W / 2;
/** The part of the card seen through the frame, with some slack behind the gold. */
const OPENING = { x: 36, y: 64, w: 216, h: 422 };
const MIDDLE = OPENING.y + OPENING.h / 2;
/** Where the symbols of a suit are laid out, between the number and the name. */
const PIPS = { w: 186, h: 284, middle: 254 };
const GOLD = "#f3d79a";
/** Symbols per row of each numbered card, from top to bottom. */
const ROWS: Record<number, number[]> = {
  2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3], 10: [3, 4, 3],
};

/** The illustration of a card, without number, name or frame. */
export function artOf(cardId: string) {
  const suit = cardId.split("-")[0];
  return suit === "major" ? `images/cards/${cardId}.webp` : `images/cards/suits/${suit}${pipsOf(cardId) > 1 ? "-pip" : ""}.webp`;
}
async function load(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
const painted = new Map<string, Promise<string>>();

/** Draws the illustration (or the symbols of the suit), the number and the name of a card behind the frame. */
export function cardFront(cardId: string, name: string, reversed: boolean) {
  const key = `${cardId}|${name}|${reversed}`;
  const image = painted.get(key) ?? draw(cardId, name, reversed);
  painted.set(key, image);
  image.catch(() => painted.delete(key));
  return image;
}

async function draw(cardId: string, name: string, reversed: boolean) {
  const suit = cardId.split("-")[0];
  const pips = pipsOf(cardId);
  const major = suit === "major";
  const [frame, art] = await Promise.all([
    load(FRAME),
    load(artOf(cardId)),
    document.fonts.load("700 16px Cinzel"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Canvas 2D is unavailable");
  c.scale(SCALE, SCALE);

  if (!major) paintVelvet(c);
  c.save();
  if (reversed) {
    c.translate(CENTER * 2, (major ? MIDDLE : PIPS.middle) * 2);
    c.rotate(Math.PI);
  }
  if (major) paintArt(c, art);
  else paintPips(c, art, pips);
  c.restore();
  if (major) shade(c);

  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = GOLD;
  c.font = "700 21px Cinzel, serif";
  c.fillText(numeralOf(cardId), CENTER, 92);
  const lines = name.split(/ (?=d[eao] )/);
  let size = 21;
  do c.font = `700 ${size}px Cinzel, serif`;
  while (Math.max(...lines.map((l) => c.measureText(l).width)) > 160 && --size > 9);
  lines.forEach((l, i) => c.fillText(l, CENTER, 418 + (i - (lines.length - 1) / 2) * size * 1.15));

  c.drawImage(frame, 0, 0, W, H);
  // Away from the main thread, so a card that is turning does not stumble.
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.92));
  if (!blob) throw new Error("The card could not be painted");
  return URL.createObjectURL(blob);
}

function paintArt(c: CanvasRenderingContext2D, art: HTMLImageElement) {
  const { x, y, w, h } = OPENING;
  const cover = Math.max(w / art.naturalWidth, h / art.naturalHeight);
  const sw = w / cover, sh = h / cover;
  c.drawImage(art, (art.naturalWidth - sw) / 2, (art.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/** Darkens both ends of the illustration so the number and the name stay readable. */
function shade(c: CanvasRenderingContext2D) {
  const { x, y, w, h } = OPENING;
  const dark = c.createLinearGradient(0, y, 0, y + h);
  dark.addColorStop(0, "#12030acc");
  dark.addColorStop(0.16, "#12030a00");
  dark.addColorStop(0.72, "#12030a00");
  dark.addColorStop(0.84, "#12030ad0");
  dark.addColorStop(1, "#12030aee");
  c.fillStyle = dark;
  c.fillRect(x, y, w, h);
}

function paintVelvet(c: CanvasRenderingContext2D) {
  const { x, y, w, h } = OPENING;
  const velvet = c.createRadialGradient(CENTER, MIDDLE - 20, 10, CENTER, MIDDLE, 240);
  velvet.addColorStop(0, "#5a1022");
  velvet.addColorStop(0.55, "#260710");
  velvet.addColorStop(1, "#0d0206");
  c.fillStyle = velvet;
  c.fillRect(x, y, w, h);
}

/** Repeats the symbol of the suit in centred rows, or shows it once and large. */
function paintPips(c: CanvasRenderingContext2D, art: HTMLImageElement, pips: number) {
  const rows = ROWS[pips] ?? [1];
  const cellW = PIPS.w / Math.max(...rows), cellH = PIPS.h / rows.length;
  const fit = Math.min((cellW * 0.92) / art.naturalWidth, (cellH * 0.94) / art.naturalHeight);
  const w = art.naturalWidth * fit, h = art.naturalHeight * fit;
  c.shadowColor = "#000c";
  c.shadowBlur = 24;
  rows.forEach((n, r) => {
    const y = PIPS.middle + (r - (rows.length - 1) / 2) * cellH - h / 2;
    for (let i = 0; i < n; i++) c.drawImage(art, CENTER + (i - (n - 1) / 2) * cellW - w / 2, y, w, h);
  });
}
