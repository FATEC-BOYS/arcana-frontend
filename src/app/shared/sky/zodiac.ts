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
export const signName = (key: string) => SIGNS[key]?.[0] ?? key;
export const planetName = (key: string) => PLANETS[key]?.[0] ?? key;
export const planetSymbol = (key: string) => (PLANETS[key]?.[1] ?? "✦") + TEXT;
/** Degrees along the zodiac, from the start of Aries. */
export const longitudeOf = (point: { sign: string; position: number }) =>
  Object.keys(SIGNS).indexOf(point.sign) * 30 + point.position;
