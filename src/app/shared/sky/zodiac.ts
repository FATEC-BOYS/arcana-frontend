import type { ChartData } from "../../core/api/models";
/** Names and symbols for the codes used by the chart API. The selector keeps symbols from turning into emoji. */
const TEXT = "\uFE0E";
const SIGNS: Record<string, [name: string, symbol: string]> = {
  Ari: ["Áries", "♈"], Tau: ["Touro", "♉"], Gem: ["Gêmeos", "♊"], Can: ["Câncer", "♋"],
  Leo: ["Leão", "♌"], Vir: ["Virgem", "♍"], Lib: ["Libra", "♎"], Sco: ["Escorpião", "♏"],
  Sag: ["Sagitário", "♐"], Cap: ["Capricórnio", "♑"], Aqu: ["Aquário", "♒"], Pis: ["Peixes", "♓"],
};
const PLANETS: Record<string, [name: string, symbol: string]> = {
  sun: ["Sol", "☉"], moon: ["Lua", "☽"], mercury: ["Mercúrio", "☿"], venus: ["Vênus", "♀"], mars: ["Marte", "♂"],
  jupiter: ["Júpiter", "♃"], saturn: ["Saturno", "♄"], uranus: ["Urano", "♅"], neptune: ["Netuno", "♆"], pluto: ["Plutão", "♇"],
};
export const signSymbols = Object.values(SIGNS).map(([, symbol]) => symbol + TEXT);
export const signNames = Object.values(SIGNS).map(([name]) => name);
export const signName = (key: string) => SIGNS[key]?.[0] ?? key;
export const planetName = (key: string) => PLANETS[key]?.[0] ?? key;
export const planetSymbol = (key: string) => (PLANETS[key]?.[1] ?? "✦") + TEXT;
/** Degrees along the zodiac, from the start of Aries. */
export const longitudeOf = (point: { sign: string; position: number }) =>
  Object.keys(SIGNS).indexOf(point.sign) * 30 + point.position;

/** Closest two symbols may sit on the ring, in degrees. */
const GAP = 13;
/** The planets in order, each with its real degree and another where its symbol does not cover a neighbour. */
export function bodiesOf(data?: ChartData) {
  const items = Object.entries(data?.planets ?? {})
    .filter(([key]) => PLANETS[key])
    .map(([key, planet]) => ({ key, ...planet, real: longitudeOf(planet), angle: longitudeOf(planet) }))
    .sort((a, b) => a.real - b.real);
  // Neighbours push each other apart until every symbol is readable.
  for (let pass = 0; pass < 40; pass++) {
    items.forEach((item, i) => {
      const next = items[(i + 1) % items.length];
      const gap = next.angle - item.angle + (i + 1 === items.length ? 360 : 0);
      if (item === next || gap >= GAP) return;
      item.angle -= (GAP - gap) / 2;
      next.angle += (GAP - gap) / 2;
    });
  }
  return items;
}
/** Turn of the zodiac that leaves the ascendant, when known, on the left. */
export const startOf = ({ ascendant }: ChartData) => 180 - (ascendant ? longitudeOf(ascendant) : 0);
