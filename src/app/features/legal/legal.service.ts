import { inject, Injectable, signal } from "@angular/core";
import { ArcanaService, errorText } from "../../core/api/arcana.service";

/** What the server really does, so that the pages never promise another number. */
export interface Facts {
  /** Who answers for the Arcana. Nothing while it is not complete: then the pages are a draft. */
  controller: { name: string; document: string; address: string; email: string } | null;
  order_hours: number;
  days: { link: number; abandoned: number; mail: number; usage: number; events: number };
}

@Injectable({ providedIn: "root" })
export class LegalService {
  private readonly api = inject(ArcanaService);
  readonly facts = signal<Facts | null>(null);
  readonly error = signal("");

  async load() {
    if (this.facts()) return;
    this.error.set("");
    try {
      this.facts.set(await this.api.request<Facts>("/legal", "GET", undefined, undefined, false));
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
}
