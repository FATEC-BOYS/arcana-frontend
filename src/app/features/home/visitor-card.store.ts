import { Injectable } from "@angular/core";
import { VisitorCard } from "../../core/api/models";

const KEY = "arcana.visitor-card";

/** The card turned without an account, kept on this device until the diary receives it. */
@Injectable({ providedIn: "root" })
export class VisitorCardStore {
  read(): VisitorCard | null {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "null");
      return typeof value?.card_id === "string" && typeof value?.name === "string" && typeof value?.claim === "string" && typeof value?.next_night_at === "number"
        ? (value as VisitorCard)
        : null;
    } catch {
      return null;
    }
  }
  write(card: VisitorCard | null) {
    try {
      if (card) localStorage.setItem(KEY, JSON.stringify(card));
      else localStorage.removeItem(KEY);
    } catch {
      /* Memory-only if storage is disabled. */
    }
  }
}
