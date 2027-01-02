import { ApiError } from "../../core/api/arcana.service";

/** What daylight saving did to the local time of a birth, as the API explains it. */
export type ClockTrouble = "twice" | "skipped" | null;
export function clockTrouble(e: unknown): ClockTrouble {
  const detail = e instanceof ApiError && e.status === 422 ? JSON.stringify(e.detail) : "";
  return detail.includes("Ambiguous local time") ? "twice" : detail.includes("did not exist") ? "skipped" : null;
}
