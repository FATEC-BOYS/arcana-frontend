/** Measures of the book on the table, in book units (a page is 5.2 by 6.8), for every scene that uses it. */
export type Kind = "wide" | "tall";
export interface Spot { x: number; y: number; z: number; turn: number; w: number; h: number }
export interface View { x: number; y: number; w: number; h: number }
export const PAGE = { w: 5.2, h: 6.8 };
/** Pixels of a DOM element per book unit, before the perspective. */
export const PX = 100;
export const spot = (x: number, y: number, w: number, h: number, turn = 0, z = 0.06): Spot => ({ x, y, z, turn, w, h });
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
/** The same frames from 0 to 1, for the controls that lie over the film. */
export const filmFrames = (count: number, film: Spot) =>
  Array.from({ length: count }, (_, i) => {
    const at = frameAt(i, count, film);
    return { x: at.x / film.w, y: at.y / film.h, w: at.w / film.w, h: at.h / film.h };
  });
