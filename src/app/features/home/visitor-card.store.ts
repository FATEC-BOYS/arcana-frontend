import { inject, Injectable } from "@angular/core";
import { ApiError, ArcanaService } from "../../core/api/arcana.service";
import { Encounters, VisitorCard } from "../../core/api/models";

const KEY = "arcana.visitor-card";

/** The card turned without an account, kept on this device until the diary receives it. */
@Injectable({ providedIn: "root" })
export class VisitorCardStore {
  private readonly api = inject(ArcanaService);
  readonly timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  /** The card already turned tonight on this device. There is one for each night. */
  tonight(): VisitorCard | null {
    const card = this.read();
    return card && card.next_night_at > Date.now() / 1000 ? card : null;
  }
  /** Draws the card of the night, for who has no account. The server decides if the one kept here still stands. */
  async draw() {
    const card = await this.api.request<VisitorCard>("/encounters/visitor", "POST", { timezone: this.timezone, claim: this.read()?.claim }, undefined, false);
    this.write(card);
    return card;
  }
  /** Gives the card to the diary of who has just signed in. Answers nothing when the diary cannot receive it. */
  async deliver(card: VisitorCard): Promise<Encounters | null> {
    try {
      const state = await this.api.request<Encounters>("/encounters", "POST", { timezone: this.timezone, claim: card.claim });
      this.write(null);
      return state;
    } catch (e) {
      // 422: the signature expired. 409: nothing left to find. Neither will change by insisting.
      if (!(e instanceof ApiError) || ![409, 422].includes(e.status)) throw e;
      this.write(null);
      return null;
    }
  }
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
  private write(card: VisitorCard | null) {
    try {
      if (card) localStorage.setItem(KEY, JSON.stringify(card));
      else localStorage.removeItem(KEY);
    } catch {
      /* Memory-only if storage is disabled. */
    }
  }
}
