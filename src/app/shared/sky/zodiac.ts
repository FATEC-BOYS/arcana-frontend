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
/** "do Sol", "da Lua", and the others without an article. */
export const ofPlanet = (key: string) => ({ sun: "do ", moon: "da " }[key] ?? "de ") + planetName(key);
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

/** The angles between two planets that have a name here. `tense` ones pull against each other. */
const ASPECTS: Record<string, { name: string; says: string; tense: boolean }> = {
  conjunction: { name: "Conjunção", says: "lado a lado", tense: false },
  sextile: { name: "Sextil", says: "a 60°, se ajudam", tense: false },
  square: { name: "Quadratura", says: "a 90°, em tensão", tense: true },
  trine: { name: "Trígono", says: "a 120°, em harmonia", tense: false },
  opposition: { name: "Oposição", says: "frente a frente", tense: true },
};
export interface Link { from: string; to: string; name: string; says: string; tense: boolean; orb: number }
/** The threads of a chart, the closest to the exact angle first. */
export function linksOf(data?: ChartData): Link[] {
  return (data?.aspects ?? [])
    .map(({ p1_name, p2_name, aspect, orbit }) => ({ ...ASPECTS[aspect], from: p1_name.toLowerCase(), to: p2_name.toLowerCase(), orb: Math.abs(orbit) }))
    .filter((link) => link.name && PLANETS[link.from] && PLANETS[link.to])
    .sort((a, b) => a.orb - b.orb);
}
/** The threads of one planet, each with the planet at its other end. */
export const linksFrom = (key: string, links: readonly Link[]) =>
  links.filter(({ from, to }) => from === key || to === key).map((link) => ({ ...link, other: link.from === key ? link.to : link.from }));
