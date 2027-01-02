import { Kind, Spot, spot, View } from "../../../shared/book/measures";

/** The deck, the cards already turned and the paper that tells what the last one says. */
export interface Layout {
  view: View;
  search: Spot;
  suits: Spot[];
  deck: Spot;
  open: Spot;
  ticket: Spot;
  back: Spot;
  page: Spot;
  tabs: Spot[];
}
const RATIO = 3.94 / 2.1;
const pile = (x: number, y: number, w: number) => spot(x, y, w, w * RATIO);
const WIDE: Layout = {
  view: { x: 0.1, y: 0, w: 14.5, h: 7.75 },
  search: spot(-3.55, 3.2, 5.6, 0.84, 0.008, 0),
  suits: [0, 1, 2, 3, 4, 5].map((i) => spot(-6.35 + i * 1.12, 2.42, 1.06, 0.46, 0, -0.1)),
  deck: pile(-5.1, -0.38, 2.3),
  open: pile(-2.05, -0.38, 2.3),
  ticket: spot(-5.1, -3.2, 2.9, 0.74, 0.014, 0.1),
  back: spot(-2.05, -3.2, 2.5, 0.56, -0.014, 0.1),
  page: spot(3.3, -0.22, 5.6, 6.75, -0.006, 0.05),
  tabs: [2.3, 1.64, 0.98].map((y) => spot(6.72, y, 1.3, 0.54, 0, -0.1)),
};
const TALL: Layout = {
  view: { x: 0, y: -0.3, w: 5.75, h: 10.6 },
  search: spot(0, 4.2, 5.3, 0.78, 0.006, 0),
  suits: [0, 1, 2, 3, 4, 5].map((i) => spot(-2.3 + i * 0.92, 3.5, 0.89, 0.46, 0, -0.1)),
  deck: pile(-1.38, 1.02, 2.06),
  open: pile(1.38, 1.02, 2.06),
  ticket: spot(-1.3, -5.05, 2.7, 0.7, 0.014, 0.1),
  back: spot(1.42, -5.05, 2.3, 0.54, -0.014, 0.1),
  page: spot(0, -3, 5.4, 3.3, -0.004, 0.05),
  tabs: [-1.66, 0, 1.66].map((x) => spot(x, -1.22, 1.56, 0.56, 0, -0.1)),
};
export const layoutFor = (kind: Kind) => (kind === "wide" ? WIDE : TALL);
