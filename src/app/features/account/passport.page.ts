import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Encounters, Usage } from "../../core/api/models";
import { artOf } from "../../shared/cards/card-art";
import { NamelessFigureComponent } from "../../shared/nameless/nameless-figure.component";

const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];
/** Characters in one line at the foot of a passport. */
const LINE = 36;
const day = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });
const clock = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const lean = (i: number) => ((i * 37) % 9) - 4;

/** The account of a person as a passport: who they are, and a stamp for each arcana that found them. */
@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, NamelessFigureComponent],
  templateUrl: "./passport.page.html",
  styleUrl: "./passport.page.css",
})
export class PassportPage {
  readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  readonly busy = signal(false);
  readonly error = signal("");
  readonly notice = signal("");
  readonly usage = signal<Usage | null>(null);
  readonly nights = signal<Encounters | null>(null);
  readonly reading = computed(() => this.usage()?.quotas["reading"]);
  readonly renews = computed(() => clock.format(new Date((this.usage()?.resets_at ?? 0) * 1000)));
  /** The last arcana found, or the observatory while none has come. */
  readonly face = computed(() => {
    const last = this.nights()?.found.at(-1);
    return last ? artOf(last.card_id) : "images/ritual/observatory.webp";
  });
  /** One place for each major arcana, in the order of the deck. */
  readonly places = computed(() => {
    const nights = this.nights();
    if (!nights) return [];
    const found = new Map(nights.found.map((x) => [x.card_id, x]));
    return Array.from({ length: nights.total }, (_, i) => {
      const card = found.get(`major-${String(i).padStart(2, "0")}`);
      return {
        roman: ROMAN[i], lean: lean(i), name: card?.name,
        art: card && artOf(card.card_id),
        night: card && day.format(new Date(card.night + "T00:00Z")).replace(/ de |\./g, " ").trim(),
      };
    });
  });
  /** The lines that a machine would read, made of the name. */
  readonly foot = computed(() => {
    const plain = (this.api.user()?.name ?? "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z]+/g, "<");
    const found = this.nights()?.found.length ?? 0;
    return [`P<ARC${plain}`, `SEM<NOME<${String(found).padStart(2, "0")}<`].map((text) => text.slice(0, LINE).padEnd(LINE, "<"));
  });
  name = "";
  confirmation = "";

  constructor() {
    void this.load();
    void this.loadNights();
  }
  private async load() {
    try {
      this.name = (await this.api.profile()).name;
      this.usage.set(await this.api.request<Usage>("/me/usage"));
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
  /** The stamps are an extra: without them the account works the same. */
  private async loadNights() {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      this.nights.set(await this.api.request<Encounters>("/encounters?timezone=" + encodeURIComponent(zone)));
    } catch (e) {
      console.warn("The nights could not be loaded", e);
    }
  }
  private async perform(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set("");
    this.notice.set("");
    try {
      await action();
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
  async save() {
    await this.perform(async () => {
      await this.api.request("/me", "PATCH", { name: this.name.trim() });
      await this.api.profile();
      this.notice.set("Nome atualizado.");
    });
  }
  async logout() {
    await this.perform(() => this.api.logout(true));
  }
  async remove() {
    if (this.confirmation !== this.api.user()?.email) return;
    await this.perform(async () => {
      await this.api.request("/me", "DELETE");
      this.api.clear();
      await this.router.navigate(["/"]);
    });
  }
}
