export type Status = "pending" | "processing" | "completed" | "failed";
export interface User {
  id: string;
  name: string;
  email: string;
  /** Absent while the server is older than the page. */
  email_confirmed?: boolean;
  terms_version?: string | null;
  news_seen?: string | null;
}
export interface Tokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}
export interface Card {
  id: string;
  name: string;
  arcana: "major" | "minor";
  suit: string | null;
  /** Three words that sum the card up. */
  keywords: string[];
  /** What the card says in its normal position. */
  meaning: string;
  reversed: string;
  love: string;
  work: string;
  question: string;
}
export interface Source {
  source_id: string;
  source: string;
  text: string;
  document_version: string;
  license: string;
}
export interface Result {
  summary: string;
  reflections: string[];
  sources: Source[];
  reviewed: boolean;
}
export interface Draw {
  card_id: string;
  name: string;
  position: string;
  reversed: boolean;
  /** What the person wrote about the card; only in the portrait. */
  words?: string;
}
export interface Reading {
  id: string;
  kind: "tarot" | "astrology";
  chart_id: string | null;
  question: string;
  facts: { spread?: string; cards?: Draw[]; chart?: ChartData };
  status: Status;
  result: Result | null;
  error_code: string | null;
  created_at: number;
}
/** A major arcana found on one night. */
export interface Encounter {
  card_id: string;
  name: string;
  night: string;
  words: string;
}
export interface Encounters {
  total: number;
  found: Encounter[];
  tonight: Encounter | null;
  next_night_at: number;
  portrait_id: string | null;
}
/** The card of someone without an account, signed by the API. */
export interface VisitorCard {
  card_id: string;
  name: string;
  claim: string;
  next_night_at: number;
}
export interface Message {
  id: string;
  sequence: number;
  question: string;
  status: Status;
  result: Result | null;
  error_code: string | null;
}
export interface Journal {
  reading_id: string;
  note: string;
  favorite: boolean;
}
export interface ChartData {
  birth_time_known: boolean;
  limitations: string[];
  planets: Record<string, { sign: string; position: number }>;
  /** Only calculated when the birth time is known. */
  ascendant?: { sign: string; position: number } | null;
  /** How the planets look at each other. Empty when the birth time is not known. */
  aspects?: { p1_name: string; p2_name: string; aspect: string; /** Degrees away from the exact angle. */ orbit: number }[];
}
export interface Chart {
  id: string;
  created_at: number;
  data: ChartData;
}
/** A chart as it is kept, with what was told about the birth. */
export interface KeptChart extends Chart {
  birth_input: { birth_date: string; birth_time: string | null; latitude: number; longitude: number; timezone: string; /** 1 is the second of two equal hours. */ fold: 0 | 1 | null };
}
export interface ChartItem {
  id: string;
  created_at: number;
  birth_input: { birth_date: string; birth_time: string | null };
}
export interface Usage {
  resets_at: number;
  messages_per_reading?: number;
  quotas: Record<string, { used: number; limit: number; remaining: number }>;
}
