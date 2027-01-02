import { Kind, Spot, spot, View } from "../../../shared/book/measures";

/** Where everything lies in a reading: the cards on one side of the table, the letter on the other. */
export interface Layout {
  cards: View;
  letter: View;
  question: Spot;
  /** Where the cards are dealt; `largest` is the width of a card that lies alone. */
  deal: Spot & { largest: number };
  /** The drawing of the sky or of the person, when the reading has no cards to turn. */
  drawing: Spot;
  ticket: Spot;
  page: Spot;
  envelope: Spot;
  tabs: Spot[];
}
const WIDE: Layout = {
  cards: { x: 0.1, y: 0, w: 14.5, h: 7.75 },
  letter: { x: 0.1, y: 0, w: 14.5, h: 7.75 },
  question: spot(-3.35, 2.98, 6.5, 1.3, 0.008, 0),
  deal: { ...spot(-3.35, 0.38, 6.6, 3.6), largest: 2.1 },
  drawing: spot(-3.35, -0.45, 6.4, 5.2, -0.01, 0),
  ticket: spot(-3.35, -3.22, 4.3, 0.84, 0.012, 0.1),
  page: spot(3.3, -0.22, 5.6, 6.75, -0.006, 0.05),
  envelope: spot(3.3, 0, 5.5, 3.85, -0.04, 0.2),
  tabs: [2.3, 1.64, 0.98].map((y) => spot(6.72, y, 1.3, 0.54, 0, -0.1)),
};
const TALL: Layout = {
  cards: { x: -3.1, y: -0.3, w: 5.75, h: 10.6 },
  letter: { x: 3.1, y: -0.3, w: 5.75, h: 10.6 },
  question: spot(-3.1, 3.45, 5.35, 1.75, 0.008, 0),
  deal: { ...spot(-3.1, 0.2, 5.5, 4.2), largest: 2.2 },
  drawing: spot(-3.1, -0.35, 5.35, 5.3, -0.01, 0),
  ticket: spot(-3.1, -4.05, 4.6, 0.9, 0.012, 0.1),
  page: spot(3.1, -0.55, 5.4, 8.2, -0.004, 0.05),
  envelope: spot(3.1, 0.2, 5.2, 3.64, -0.04, 0.2),
  tabs: [-1.66, 0, 1.66].map((x) => spot(3.1 + x, 3.72, 1.56, 0.6, 0, -0.1)),
};
export const layoutFor = (kind: Kind) => (kind === "wide" ? WIDE : TALL);

/** Each card, and under it the label of its place and the line with what came out. */
export function cardPlaces(count: number, { deal }: Layout) {
  const ratio = 3.94 / 2.1, gap = 0.14;
  const w = Math.min((deal.w - gap * (count - 1)) / count, deal.h / ratio, deal.largest), h = w * ratio;
  const names = count > 1 ? w + gap : 2.9;
  return Array.from({ length: count }, (_, i) => {
    const x = deal.x + (i - (count - 1) / 2) * (w + gap), low = deal.y - h / 2;
    return {
      card: spot(x, deal.y, w, h, [-0.022, 0.014, 0.03][i % 3], 0.02 + i * 0.03),
      label: spot(x, low - 0.38, names - 0.1, 0.76, [0.02, -0.015, 0.012][i % 3], 0.16),
      result: spot(x, low - 1, names, 0.4),
    };
  });
}
