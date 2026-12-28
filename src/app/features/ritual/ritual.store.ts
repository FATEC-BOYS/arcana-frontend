import { Injectable } from "@angular/core";

/** Keeps the chosen question in memory while the visitor signs in. Never persisted. */
@Injectable({ providedIn: "root" })
export class RitualStore {
  pending: { question: string; spread: string } | null = null;
}
