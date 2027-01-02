import { majorIndex } from "../cards/card-ranks";

/** Radius of the drawing, in a square that goes from -100 to 100. */
export const RADIUS = 88;
const round = (n: number) => Math.round(n * 10) / 10;

/**
 * The drawing of the nameless card. Each major arcana has a fixed place in the circle and a line
 * joins them in the order of the nights, so two people only get the same figure by walking the
 * same path. Curves are pulled towards the centre: neighbours draw petals, opposites draw almost
 * straight lines.
 */
export function figureOf(path: readonly { card_id: string }[], total: number) {
  const points = path.map(({ card_id }) => {
    const angle = (majorIndex(card_id) / total) * Math.PI * 2 - Math.PI / 2;
    return { x: round(RADIUS * Math.cos(angle)), y: round(RADIUS * Math.sin(angle)) };
  });
  const pull = ({ x, y }: { x: number; y: number }) => `${round(x * 0.35)} ${round(y * 0.35)}`;
  const lines = points.slice(1).map((p, i) => `M${points[i].x} ${points[i].y}C${pull(points[i])} ${pull(p)} ${p.x} ${p.y}`);
  return { points, lines };
}
