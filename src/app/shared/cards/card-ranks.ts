const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];
const RANKS = ["ace", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** How many symbols a numbered card shows; court cards show a single one. */
export function pipsOf(cardId: string) {
  return RANKS.indexOf(cardId.split("-")[1]) + 1 || 1;
}
/** Place of a major arcana in the circle, counting from zero. */
export const majorIndex = (cardId: string) => Number(cardId.split("-")[1]);
export function numeralOf(cardId: string) {
  const [group, rank] = cardId.split("-");
  if (group === "major") return ROMAN[Number(rank)] ?? "";
  return ROMAN[RANKS.indexOf(rank) + 1 || -1] ?? "✦";
}
