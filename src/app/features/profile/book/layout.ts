import { Kind, Spot, spot, View } from "../../../shared/book/measures";

/** Where everything lies on the pages of the account. */
export interface Layout {
  left: View;
  right: View;
  turn: number;
  title: Spot;
  portrait: Spot;
  who: Spot;
  ticket: Spot;
  doors: Spot;
  found: Spot;
  cards: Spot;
}
const CARD = 3.94 / 2.1;
const PAGES = {
  title: spot(-2.68, 2.72, 4.1, 0.62),
  portrait: spot(-3.72, 0.55, 1.72, 1.72 * CARD, 0.03, 0.12),
  who: spot(-1.66, 0.55, 2.1, 3.4),
  ticket: spot(-2.68, -1.95, 3.5, 0.74, 0.012, 0.12),
  doors: spot(-2.68, -2.8, 4.1, 0.5),
  found: spot(2.68, 2.72, 4.2, 0.62),
  cards: spot(2.68, -0.3, 4.3, 5.2),
};
const WIDE: Layout = { ...PAGES, left: { x: 0.1, y: 0, w: 14.5, h: 7.75 }, right: { x: 0.1, y: 0, w: 14.5, h: 7.75 }, turn: -0.014 };
const TALL: Layout = { ...PAGES, left: { x: -2.62, y: 0, w: 5.75, h: 9 }, right: { x: 2.62, y: 0, w: 5.75, h: 9 }, turn: 0 };
export const layoutFor = (kind: Kind) => (kind === "wide" ? WIDE : TALL);

const COLUMNS = 6, GAP = 0.1;
/** The cards of the deck in rows, in book units from the middle of their place. */
export function cardSpots(total: number, { cards: area }: Layout): Spot[] {
  const rows = Math.ceil(total / COLUMNS);
  const w = Math.min((area.w - GAP * (COLUMNS - 1)) / COLUMNS, (area.h - GAP * (rows - 1)) / rows / CARD), h = w * CARD;
  return Array.from({ length: total }, (_, i) => {
    const row = Math.floor(i / COLUMNS), inRow = Math.min(COLUMNS, total - row * COLUMNS), from = (i % COLUMNS) - (inRow - 1) / 2;
    return spot(area.x + from * (w + GAP), area.y + area.h / 2 - h / 2 - row * (h + GAP), w, h, 0, 0.05);
  });
}
