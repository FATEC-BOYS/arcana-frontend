import { majorIndex } from "../cards/card-ranks";

/** Radius of the drawing, in a square that goes from -100 to 100. */
export const RADIUS = 92;
/** Rings of the drawing: the web in the middle and the petals around it. */
const WEB = 44, FOOT = 50, TIP = 89;
const round = (n: number) => Math.round(n * 10) / 10;
const at = (r: number, angle: number) => `${round(r * Math.cos(angle))} ${round(r * Math.sin(angle))}`;

/**
 * The drawing of the nameless card: a rosette with one petal for each major arcana, whole since the
 * first night. The petal of an arcana lights up when it is found, and a thread crosses the web in the
 * middle in the order of the nights, so two people only get the same figure by walking the same path.
 */
export function figureOf(path: readonly { card_id: string }[], total: number) {
  const angle = (i: number) => (i / total) * Math.PI * 2 - Math.PI / 2, half = Math.PI / total;
  const found = new Set(path.map((c) => majorIndex(c.card_id)));
  const places = Array.from({ length: total }, (_, i) => i);
  const petals = places.map((i) => {
    const a = angle(i);
    return {
      found: found.has(i),
      shape: `M${at(FOOT, a)}C${at(64, a - half * 1.5)} ${at(80, a - half * 1.35)} ${at(TIP, a)}C${at(80, a + half * 1.35)} ${at(64, a + half * 1.5)} ${at(FOOT, a)}Z`,
      vein: `M${at(FOOT + 6, a)}L${at(TIP - 11, a)}`,
      bead: { x: round(WEB * Math.cos(a)), y: round(WEB * Math.sin(a)) },
    };
  });
  const jump = Math.max(1, Math.round(total * 0.41));
  const web = places.map((i) => `M${at(WEB, angle(i))}L${at(WEB, angle(i + jump))}`);
  const walked = path.map((c) => angle(majorIndex(c.card_id)));
  const thread = walked.slice(1).map((a, i) => `M${at(WEB, walked[i])}L${at(WEB, a)}`);
  return { petals, web, thread, rings: [RADIUS, WEB] };
}
