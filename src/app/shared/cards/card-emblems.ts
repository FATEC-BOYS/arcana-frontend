/** Original line emblems, drawn on a 100×100 grid and keyed by the API card id. */
const star = (cx: number, cy: number, r: number, k = 0.22) => {
  const p = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const d = i % 2 ? r * k : r;
    p.push(`${(cx + d * Math.cos(a)).toFixed(1)} ${(cy + d * Math.sin(a)).toFixed(1)}`);
  }
  return `M${p.join("L")}Z`;
};
const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const rays = (cx: number, cy: number, a: number, b: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i * 2 * Math.PI) / n;
    const e = i % 2 ? b : a + (b - a) * 0.6;
    return `M${(cx + a * Math.cos(t)).toFixed(1)} ${(cy + a * Math.sin(t)).toFixed(1)}L${(cx + e * Math.cos(t)).toFixed(1)} ${(cy + e * Math.sin(t)).toFixed(1)}`;
  }).join("");

export const EMBLEMS: Record<string, string> = {
  "major-00": `M18 84H52L60 70L72 84M34 84C34 62 38 50 50 42M50 42L66 30M66 30a7 7 0 1 0 1 0${star(26, 26, 12)}${circle(50, 34, 7)}`,
  "major-01": `M50 92V40${star(50, 26, 15)}M34 58C22 48 22 72 34 62C42 54 58 72 66 62C78 72 78 48 66 58C58 66 42 48 34 58Z`,
  "major-02": `M24 88V20M76 88V20M18 20H30M70 20H82M18 88H30M70 88H82M62 34A18 18 0 1 0 62 66A22 22 0 0 1 62 34Z${star(64, 50, 7)}`,
  "major-03": `M24 40L30 62H70L76 40L62 50L50 30L38 50Z${circle(50, 24, 4)}M50 70V92M40 80H60M28 70H72`,
  "major-04": `M28 90V44H72V90M28 60H72M22 90H78M34 44C20 40 18 22 32 20C40 20 40 32 32 32M66 44C80 40 82 22 68 20C60 20 60 32 68 32M50 44V28`,
  "major-05": `M50 10V90M36 24H64M30 38H70M24 52H76${circle(34, 76, 8)}${circle(66, 76, 8)}M42 76H58`,
  "major-06": `M50 86C16 62 16 36 34 34C44 34 50 44 50 50C50 44 56 34 66 34C84 36 84 62 50 86Z${star(50, 20, 12)}M50 50V86`,
  "major-07": `M22 34H78L70 66H30Z${circle(34, 78, 11)}${circle(66, 78, 11)}${star(50, 20, 11)}M34 67V89M23 78H45M66 67V89M55 78H77`,
  "major-08": `${circle(50, 56, 17)}${rays(50, 56, 21, 32, 20)}M43 54h2M55 54h2M46 63Q50 67 54 63M36 16C26 8 26 28 36 20C44 14 56 28 64 20C74 28 74 8 64 16C56 22 44 8 36 16Z`,
  "major-09": `M40 34H60L66 74H34ZM40 34C40 18 60 18 60 34M50 18V10M34 74H66V82H34Z${star(50, 54, 13)}M22 54h6M72 54h6`,
  "major-10": `${circle(50, 50, 36)}${circle(50, 50, 26)}${circle(50, 50, 7)}M50 14V43M50 57V86M14 50H43M57 50H86M25 25L45 45M55 55L75 75M75 25L55 45M45 55L25 75`,
  "major-11": `M50 12V88M34 88H66M18 30H82M18 30L8 56H28ZM82 30L72 56H92ZM8 56Q18 68 28 56M72 56Q82 68 92 56${circle(50, 14, 4)}`,
  "major-12": `M20 14H80M50 14V34M50 34L38 50H58L50 34M50 50V70${circle(50, 78, 8)}${rays(50, 78, 11, 17, 12)}`,
  "major-13": `M26 90L64 14M64 14C40 10 22 22 16 42C30 30 46 28 60 26M62 74C62 62 82 62 82 74C82 86 62 86 62 74M72 84V94M66 90L72 94L78 90`,
  "major-14": `M24 22H48L44 44H28ZM36 44V54M52 58H76L72 80H56ZM64 80V90M56 90H72M46 30C64 34 66 44 64 58M42 38C54 42 58 48 58 58`,
  "major-15": `${circle(32, 40, 13)}${circle(68, 40, 13)}M45 40H55M32 53V60M68 53V60M32 60a5 7 0 1 0 1 0M68 60a5 7 0 1 0 1 0M50 88C38 78 40 68 50 60C60 68 62 78 50 88Z${star(50, 18, 9)}`,
  "major-16": `M34 90V40H66V90M28 40V30H36V36H46V30H54V36H64V30H72V40ZM46 60H54V72H46ZM74 6L56 22L64 24L50 40M20 52L26 60M78 56L84 64`,
  "major-17": `${star(50, 40, 28)}${star(20, 24, 8)}${star(80, 24, 8)}${star(20, 58, 7)}${star(80, 58, 7)}M22 80Q36 72 50 80T78 80M30 90Q40 84 50 90T70 90`,
  "major-18": `M62 14A26 26 0 1 0 74 56A30 30 0 0 1 62 14ZM16 90V70H28V90M72 90V70H84V90M36 90Q50 78 64 90${star(72, 30, 7)}M44 72v6M56 72v6M50 68v6`,
  "major-19": `${circle(50, 50, 18)}${rays(50, 50, 23, 42, 24)}M42 48Q45 45 48 48M52 48Q55 45 58 48M44 57Q50 63 56 57`,
  "major-20": `M18 26L58 44V24L18 34ZM58 20C70 24 70 44 58 48M66 34H82M50 60V92M36 74H64M26 60Q50 50 74 60`,
  "major-21": `M50 10C76 14 84 34 84 50C84 66 76 86 50 90C24 86 16 66 16 50C16 34 24 14 50 10Z${circle(50, 50, 20)}M30 50H70M50 30C38 42 38 58 50 70C62 58 62 42 50 30${star(50, 10, 7)}${star(50, 90, 7)}`,
  wands: `M44 92L56 22M56 22C44 14 50 4 60 4C70 10 66 20 56 22M52 46C66 44 70 34 70 30C60 30 54 36 52 46M50 62C36 60 30 50 30 46C40 46 48 52 50 62${star(24, 26, 9)}${star(78, 66, 9)}`,
  cups: `M24 20H76C76 48 64 56 50 58C36 56 24 48 24 20ZM50 58V80M34 88Q50 74 66 88ZM24 28C8 28 12 48 30 46M76 28C92 28 88 48 70 46${star(50, 38, 11)}`,
  swords: `M50 6L57 18V64H43V18ZM50 18V64M28 64H72M28 64Q24 70 30 72M72 64Q76 70 70 72M46 64V84H54V64${circle(50, 89, 5)}`,
  pentacles: `${circle(50, 50, 38)}${circle(50, 50, 31)}${circle(50, 50, 11)}${rays(50, 50, 14, 27, 16)}`,
};

const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];
const RANKS = ["ace", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

export function emblemOf(cardId: string) {
  return EMBLEMS[cardId] ?? EMBLEMS[cardId.split("-")[0]] ?? "";
}
export function numeralOf(cardId: string) {
  const [group, rank] = cardId.split("-");
  if (group === "major") return ROMAN[Number(rank)] ?? "";
  return ROMAN[RANKS.indexOf(rank) + 1 || -1] ?? "✦";
}
