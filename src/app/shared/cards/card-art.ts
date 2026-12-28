import { emblemOf, numeralOf } from "./card-emblems";

export const cardBack = "images/ui/card-back.webp";
const FRAME = "images/ui/card-front.webp";
/** Measures of the illustrated frame, in its original pixels. */
const W = 288, SCALE = 2.5, CENTER = 144, MIDDLE = 236;
const WINE = "#6d0c1f";

async function load(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
const painted = new Map<string, Promise<string>>();

/** Draws the symbol and the name of a card inside the illustrated frame. */
export function cardFront(cardId: string, name: string, reversed: boolean) {
  const key = `${cardId}|${name}|${reversed}`;
  const image = painted.get(key) ?? draw(cardId, name, reversed);
  painted.set(key, image);
  image.catch(() => painted.delete(key));
  return image;
}

async function draw(cardId: string, name: string, reversed: boolean) {
  const [frame] = await Promise.all([load(FRAME), document.fonts.load("700 16px Cinzel")]);
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = frame.naturalHeight;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Canvas 2D is unavailable");
  c.drawImage(frame, 0, 0);
  c.scale(SCALE, SCALE);

  const pearl = c.createRadialGradient(CENTER, MIDDLE, 20, CENTER, MIDDLE, 84);
  pearl.addColorStop(0, "#efe4e0");
  pearl.addColorStop(1, "#efe4e000");
  c.fillStyle = pearl;
  c.fillRect(CENTER - 84, MIDDLE - 84, 168, 168);

  c.textAlign = "center";
  c.textBaseline = "middle";
  c.save();
  if (reversed) {
    c.translate(CENTER * 2, MIDDLE * 2);
    c.rotate(Math.PI);
  }
  c.fillStyle = WINE;
  c.font = "700 21px Cinzel, serif";
  c.fillText(numeralOf(cardId), CENTER, MIDDLE - 80);
  c.translate(CENTER - 63, MIDDLE - 58);
  c.scale(1.26, 1.26);
  c.lineJoin = c.lineCap = "round";
  const emblem = new Path2D(emblemOf(cardId));
  c.strokeStyle = "#d9a860";
  c.lineWidth = 4.6;
  c.stroke(emblem);
  c.strokeStyle = WINE;
  c.lineWidth = 2.4;
  c.stroke(emblem);
  c.restore();

  const lines = name.split(/ (?=d[eao] )/);
  c.fillStyle = WINE;
  let size = 19;
  do c.font = `700 ${size}px Cinzel, serif`;
  while (Math.max(...lines.map((l) => c.measureText(l).width)) > 138 && --size > 9);
  lines.forEach((l, i) => c.fillText(l, CENTER, 357 + (i - (lines.length - 1) / 2) * size * 1.15));
  return canvas.toDataURL("image/webp", 0.92);
}
