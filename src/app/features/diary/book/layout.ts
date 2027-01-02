import { Kind, Spot, spot, View } from "../../../shared/book/measures";

/** What the open pages are showing. */
export type Spread = "reading" | "index" | "empty";

/** Where everything lies on the pages of the diary. */
export interface Layout {
  left: View;
  right: View;
  turn: number;
  head: Spot;
  cards: Spot;
  ticket: Spot;
  letter: Spot;
  notes: Spot;
  lines: Spot;
  photo: Spot;
  listLeft: Spot;
  listRight: Spot;
  previous: Spot;
  next: Spot;
  tabs: Spot[];
  film: Spot;
}
/** The pages themselves are the same on every screen. */
const PAGES = {
  head: spot(-2.68, 2.27, 4.04, 1.5),
  cards: spot(-2.64, -0.42, 4.6, 3.55),
  ticket: spot(-2.8, -2.76, 3.7, 0.78, 0.02, 0.14),
  letter: spot(2.66, 1.6, 4.72, 3.15, -0.016, 0.12),
  notes: spot(2.66, -1.66, 4.3, 3.15),
  lines: spot(2.66, -1.47, 4.3, 1.9),
  photo: spot(-2.64, -0.42, 2.95, 3.35, 0.05),
  listLeft: spot(-2.64, 0, 4.3, 5.9),
  listRight: spot(2.66, 0, 4.3, 5.9),
};
const WIDE: Layout = {
  ...PAGES,
  left: { x: -0.95, y: 0, w: 14.5, h: 7.75 },
  right: { x: -0.95, y: 0, w: 14.5, h: 7.75 },
  turn: -0.022,
  previous: spot(-4.86, -3.06, 0.62, 0.62, 0, 0.16),
  next: spot(4.86, -3.06, 0.62, 0.62, 0, 0.16),
  tabs: [2.35, 1.72, 1.09].map((y) => spot(5.74, y, 1.3, 0.52, 0, -0.12)),
  film: spot(-6.75, 0.05, 2.05, 7.3, 0.045, 0.1),
};
const TALL: Layout = {
  ...PAGES,
  left: { x: -2.62, y: -0.72, w: 5.75, h: 10.6 },
  right: { x: 2.62, y: -0.72, w: 5.75, h: 10.6 },
  turn: 0,
  previous: spot(-4.86, -3.06, 0.62, 0.62, 0, 0.16),
  next: spot(-0.42, -3.06, 0.62, 0.62, 0, 0.16),
  tabs: [-4.3, -2.62, -0.94].map((x) => spot(x, 3.72, 1.56, 0.62, 0, -0.12)),
  film: spot(-2.62, -4.72, 5.6, 1.66, 0, 0.12),
};
export const layoutFor = (kind: Kind) => (kind === "wide" ? WIDE : TALL);

/** The cards of a reading side by side, slightly uneven; a card alone is larger. */
export function cardSpots(count: number, { cards: area }: Layout): Spot[] {
  const ratio = 3.94 / 2.1, gap = 0.1;
  const w = Math.min((area.w - gap * (count - 1)) / count, area.h / ratio, 1.66), h = w * ratio;
  return Array.from({ length: count }, (_, i) => {
    const from = i - (count - 1) / 2;
    return spot(area.x + from * (w + gap), area.y + area.h / 2 - h / 2 - Math.abs(from) * 0.06, w, h, -0.035 * (from || 0.8), 0.2 + i * 0.03);
  });
}
