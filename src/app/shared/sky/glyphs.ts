/** Strokes of the signs and planets in a box of 20 units, so they look the same whatever fonts a device has. */
export const SIGN_STROKES = [
  "M-9-3C-9-9-3-9 0 0V9M9-3C9-9 3-9 0 0",
  "M-8-9C-6-3 6-3 8-9M0-4A6.5 6.5 0 1 0 .01-4Z",
  "M-8-9Q0-5 8-9M-8 9Q0 5 8 9M-4-7V7M4-7V7",
  "M-9-3a3 3 0 1 0 6 0a3 3 0 1 0-6 0M-9-3C-8-9 3-9 9-6M9 3a3 3 0 1 0-6 0a3 3 0 1 0 6 0M9 3C8 9-3 9-9 6",
  "M-8 3a3 3 0 1 0 6 0a3 3 0 1 0-6 0M-3 1C-8-6-4-9 0-9C7-9 5-3 3 2C1 8 4 10 8 7",
  "M-9-8Q-7-8-7-5V6M-7-5Q-3-10-3-4V6M-3-5Q1-10 1-4V5Q1 9 6 10M1-3Q8-6 6 1Q4 5-2 9",
  "M-9 8H9M-9 3H-3C-8-2-5-8 0-8S8-2 3 3H9",
  "M-9-8Q-7-8-7-5V6M-7-5Q-3-10-3-4V6M-3-5Q1-10 1-4V5Q1 9 8 7M5 4 8 7 5 10",
  "M-8 8 8-8M0-8H8V0M-6-1 1 6",
  "M-9-8Q-6-8-6-3V5M-6-3Q-3-10 0-6V4Q0 9-4 9M0 3a3.5 3.5 0 1 1 3 4Q0 7 0 3",
  "M-9-2-5-6-1-2 3-6 7-2 9-4M-9 5-5 1-1 5 3 1 7 5 9 3",
  "M-7-9Q0 0-7 9M7-9Q0 0 7 9M-7 0H7",
];
/** Each planet with its strokes and the arcana that tradition gives it. */
export const PLANET_STROKES: Record<string, { stroke: string; arcana: string }> = {
  sun: { stroke: "M0-7a7 7 0 1 0 .01 0ZM0-1a1 1 0 1 0 .01 0Z", arcana: "major-19" },
  moon: { stroke: "M3-9A9 9 0 1 0 3 9A11 11 0 0 1 3-9Z", arcana: "major-02" },
  mercury: { stroke: "M0-5a4.5 4.5 0 1 0 .01 0ZM0 4V10M-3 7H3M-4-10Q0-3 4-10", arcana: "major-01" },
  venus: { stroke: "M0-9a5 5 0 1 0 .01 0ZM0 1V10M-4 6H4", arcana: "major-03" },
  mars: { stroke: "M-2-3a6 6 0 1 0 .01 0ZM2-1 8-8M3-8H8V-3", arcana: "major-16" },
  jupiter: { stroke: "M-7-6C-3-11 3-7-1-1Q-3 3-7 4H7M4-9V9", arcana: "major-10" },
  saturn: { stroke: "M-3-10V5M-7-6H1M-3-1C1-6 7-3 4 2Q1 6 4 9L7 7", arcana: "major-21" },
  uranus: { stroke: "M-7-9V1M7-9V1M-7-4H7M0-9V4M0 4a2.5 2.5 0 1 0 .01 0Z", arcana: "major-00" },
  neptune: { stroke: "M-8-8Q-8 2 0 2T8-8M0-9V9M-4 6H4", arcana: "major-12" },
  pluto: { stroke: "M0-9a3 3 0 1 0 .01 0ZM-6-6Q-6 1 0 1T6-6M0 1V10M-4 6H4", arcana: "major-20" },
};
