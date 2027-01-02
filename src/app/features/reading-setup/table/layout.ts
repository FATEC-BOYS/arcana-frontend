import { Kind, Spot, spot, View } from "../../../shared/book/measures";

/** The note with the question, the deck and the cards that leave it. */
export interface Layout {
  view: View;
  title: Spot;
  page: Spot;
  envelope: Spot;
  deck: Spot;
  /** Where the chosen cards wait, closed. */
  drawn: Spot;
  ticket: Spot;
}
const RATIO = 3.94 / 2.1;
const card = (x: number, y: number, w: number) => spot(x, y, w, w * RATIO);
const WIDE: Layout = {
  view: { x: 0.1, y: 0, w: 14.5, h: 7.75 },
  title: spot(-3.35, 2.98, 6.5, 1.1, 0.008, 0),
  page: spot(3.3, 0.44, 5.6, 5.95, -0.006, 0.05),
  envelope: spot(3.3, 0.5, 5.5, 3.85, -0.04, 0.2),
  deck: card(-5.45, -0.5, 1.95),
  drawn: card(-1.97, -0.5, 1.45),
  ticket: spot(3.3, -3.2, 4.3, 0.84, 0.012, 0.1),
};
const TALL: Layout = {
  view: { x: 0, y: -0.3, w: 5.75, h: 10.6 },
  title: spot(0, 3.98, 5.3, 0.82, 0.006, 0),
  page: spot(0, 0.72, 5.4, 5.36, -0.004, 0.05),
  envelope: spot(0, 0.8, 5.2, 3.64, -0.04, 0.2),
  deck: card(-1.95, -3.2, 1.12),
  drawn: card(0.75, -3.2, 1.05),
  ticket: spot(0, -4.8, 4.2, 0.76, 0.012, 0.1),
};
export const layoutFor = (kind: Kind) => (kind === "wide" ? WIDE : TALL);
/** A small fan: the cards in the middle stand a little higher. */
export function fan(i: number, count: number, { drawn }: Layout) {
  const from = i - (count - 1) / 2;
  return { x: drawn.x + from * (drawn.w + 0.1), y: drawn.y - from * from * 0.07, z: 0.03 + i * 0.03, turn: -from * 0.05 };
}
