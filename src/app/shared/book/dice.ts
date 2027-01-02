/** Repeatable noise, so a paper keeps the same torn edge when it is drawn again. */
export function dice(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
