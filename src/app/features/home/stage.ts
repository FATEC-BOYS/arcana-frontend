/** Where everything stands on the home stage, in stage pixels; the whole stage is then scaled. */
export interface Stage {
  kind: "wide" | "tall" | "low";
  scale: number;
  width: number;
  height: number;
  wheel: { x: number; y: number; scale: number };
  /** Centre of a window of the wheel, from its position in the list and its angle. */
  place: (index: number, angle: number) => { x: number; y: number };
}
const WIDE = { width: 1600, height: 900 };
const TALL = { width: 430, height: 760 };
const LOW = { width: 960, height: 480 };
const fit = (w: number, h: number, size: { width: number; height: number }) => Math.min(w / size.width, h / size.height);

export function stageFor(w: number, h: number): Stage {
  if (w / h < 0.8) {
    // Phones: the spare height of longer screens goes to the wheel.
    const scale = fit(w, h, TALL), height = h / scale;
    const spare = Math.min(1, (height - TALL.height) / 170);
    return {
      kind: "tall", scale, width: TALL.width, height,
      wheel: { x: TALL.width / 2, y: 246 + (height - TALL.height) * 0.42, scale: 0.55 + spare * 0.09 },
      place: (i) => ({ x: 58 + i * 104.5, y: height - 256 }),
    };
  }
  if (h < 560)
    return {
      kind: "low", scale: fit(w, h, LOW), ...LOW,
      wheel: { x: 232, y: 214, scale: 0.56 },
      place: (i) => ({ x: 530 + i * 110, y: 150 }),
    };
  return {
    kind: "wide", scale: fit(w, h, WIDE), ...WIDE,
    wheel: { x: 890, y: 440, scale: 1 },
    place: (_, angle) => {
      const a = (angle * Math.PI) / 180;
      return { x: 938 + 435 * Math.cos(a), y: 446 + 396 * Math.sin(a) };
    },
  };
}
