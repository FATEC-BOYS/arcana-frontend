import { Injectable } from "@angular/core";
import { VisitorCard } from "../../core/api/models";

/** Keeps the question and the card on the table in memory while the visitor signs in. The question is never persisted. */
@Injectable({ providedIn: "root" })
export class RitualStore {
  pending: { question: string; card: VisitorCard } | null = null;
  /** Gives it only once: a later reading starts from nothing. */
  take() {
    const pending = this.pending;
    this.pending = null;
    return pending;
  }
}
