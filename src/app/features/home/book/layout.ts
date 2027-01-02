/**
 * Where everything lies on the table, in book units (a page is 5.2 by 6.8). The book is the same on
 * every screen; the camera and the loose papers are what change.
 */
export type Kind = "wide" | "tall";
export interface Spot { x: number; y: number; z: number; turn: number; w: number; h: number }
export interface View { x: number; y: number; w: number; h: number }
export const PAGE = { w: 5.2, h: 6.8 };
/** Pixels of a DOM element per book unit, before the perspective. */
export const PX = 100;
const spot = (x: number, y: number, w: number, h: number, turn = 0, z = 0.06): Spot => ({ x, y, z, turn, w, h });

export interface Layout {
  /** What the camera frames: the card and, when the stamps do not fit beside it, the stamps. */
  card: View;
  stamps: View;
  turn: number;
  photo: Spot;
  tag: Spot;
  arcana: Spot;
  ticket: Spot;
  caption: Spot;
  note: Spot;
  sheet: Spot;
  film: Spot;
}
const WIDE: Layout = {
  card: { x: -0.95, y: 0, w: 14.5, h: 7.75 },
  stamps: { x: -0.95, y: 0, w: 14.5, h: 7.75 },
  turn: -0.022,
  photo: spot(-3.38, 0.3, 3.35, 4.1, 0.05),
  tag: spot(-3.75, -1.74, 2.5, 0.66, -0.06, 0.45),
  arcana: spot(-1.3, 0.12, 2.1, 3.94, -0.07, 0.44),
  ticket: spot(-2.65, -2.72, 4.5, 0.92, 0.025, 0.14),
  caption: spot(-2.6, -2.72, 4.6, 1, 0, 0.1),
  note: spot(2.68, 1.5, 4.75, 3.2, -0.022, 0.12),
  sheet: spot(2.68, -1.84, 4.42, 2.5),
  film: spot(-6.75, 0.05, 2.05, 7.3, 0.045, 0.1),
};
const TALL: Layout = {
  card: { x: -2.62, y: -0.6, w: 5.75, h: 10.7 },
  stamps: { x: 2.62, y: -0.6, w: 5.75, h: 10.7 },
  turn: 0,
  photo: spot(-3.52, 0.62, 3.1, 3.7, 0.045),
  tag: spot(-3.85, -1.2, 2.4, 0.64, -0.06, 0.45),
  arcana: spot(-1.28, 0.42, 1.98, 3.71, -0.07, 0.44),
  ticket: spot(-2.62, -2.05, 4.5, 0.92, 0.02, 0.24),
  caption: spot(-2.62, -1.98, 4.7, 0.9, 0, 0.1),
  note: spot(-2.62, -4.05, 5.2, 3.1, 0.008, 0.16),
  sheet: spot(2.62, -0.6, 4.7, 4.9),
  film: spot(-2.62, 4.0, 5.6, 1.25, 0, 0.12),
};
export const layoutFor = (kind: Kind) => (kind === "wide" ? WIDE : TALL);
export const kindFor = (w: number, h: number): Kind => (w / h < 0.95 ? "tall" : "wide");

/** Place of each stamp on its sheet, from 0 to 1. The nameless card takes the last two places. */
export function stampGrid(total: number, kind: Kind) {
  const cols = kind === "wide" ? 8 : 5;
  const rows = Math.ceil((total + 2) / cols);
  const cell = (i: number, wide = 1) => ({ x: (i % cols) / cols, y: Math.floor(i / cols) / rows, w: wide / cols, h: 1 / rows });
  return { stamps: Array.from({ length: total }, (_, i) => cell(i)), nameless: cell(cols * rows - 2, 2) };
}

/** Place of each picture on the strip of film, in book units from its top left corner. */
export function frameAt(i: number, n: number, { w, h }: Spot) {
  const down = h > w, hole = 0.27, gap = 0.1;
  const size = ((down ? h : w) - 0.3 - gap * (n - 1)) / n, from = 0.15 + i * (size + gap);
  return down ? { x: hole, y: from, w: w - hole * 2, h: size } : { x: from, y: hole * 0.72, w: size, h: h - hole * 1.44 };
}
