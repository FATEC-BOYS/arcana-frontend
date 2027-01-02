import { computed, effect, inject, Injectable, signal, untracked } from "@angular/core";
import { ArcanaService } from "../api/arcana.service";
import { Usage } from "../api/models";

const clock = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** What the account still has today, as the server counts it. Without an answer nothing is shown nor closed. */
@Injectable({ providedIn: "root" })
export class UsageService {
  private readonly api = inject(ArcanaService);
  private readonly told = signal<Usage | null>(null);
  readonly reading = computed(() => this.told()?.quotas?.["reading"]);
  /** Questions in the conversations of today, whatever the reading. */
  readonly message = computed(() => this.told()?.quotas?.["message"]);
  readonly spent = computed(() => this.reading()?.remaining === 0);
  readonly last = computed(() => this.reading()?.remaining === 1);
  /** Questions that fit in the conversation of one reading. */
  readonly perReading = computed(() => this.told()?.messages_per_reading);
  /** "à meia-noite", or the hour it is here when the day of the house turns. */
  readonly renews = computed(() => {
    const at = clock.format(new Date((this.told()?.resets_at ?? 0) * 1000));
    return at === "00:00" ? "à meia-noite" : "às " + at;
  });
  private ticket = 0;

  constructor() {
    effect(() => {
      const signedIn = this.api.signedIn();
      this.api.asked();
      untracked(() => (signedIn ? void this.refresh() : this.forget()));
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && this.api.signedIn()) void this.refresh();
    });
  }
  async refresh() {
    const ticket = ++this.ticket;
    try {
      const told = await this.api.request<Usage>("/me/usage");
      if (ticket === this.ticket) this.told.set(told);
    } catch {
      // The server still keeps the limit: here it only stops being told.
      if (ticket === this.ticket) this.told.set(null);
    }
  }
  private forget() {
    this.ticket++;
    this.told.set(null);
  }
}
