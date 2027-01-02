import { Component, computed, effect, ElementRef, inject, signal, viewChild } from "@angular/core";
import { FineComponent } from "../../shared/ui/fine.component";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Card, Encounters } from "../../core/api/models";
import { UsageService } from "../../core/usage/usage.service";
import { TablePage } from "../../shared/book/table.page";
import { cardBack, cardFront } from "../../shared/cards/card-art";
import { NamelessFigureComponent } from "../../shared/nameless/nameless-figure.component";
import { TopBarComponent } from "../../shared/ui/top-bar.component";
import { VeilComponent } from "../../shared/ui/veil.component";
import type { ProfileScene } from "./book/profile.scene";
import { cardSpots, layoutFor } from "./book/layout";

const day = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" });

/** The account of a person: their own card, still without a name of arcana, and those that found them. */
@Component({
  standalone: true,
  imports: [FineComponent, FormsModule, RouterLink, NamelessFigureComponent, TopBarComponent, VeilComponent],
  templateUrl: "./profile.page.html",
  styleUrls: ["../../shared/book/table.page.css", "./profile.page.css"],
})
export class ProfilePage extends TablePage<ProfileScene> {
  readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  private readonly farewell = viewChild.required<ElementRef<HTMLDialogElement>>("farewell");
  readonly busy = signal(false);
  readonly error = signal("");
  /** The dialog is open: what goes wrong is said inside it, for the page under it cannot be read. */
  readonly leaving = signal(false);
  readonly notice = signal("");
  readonly asked = signal(false);
  readonly usage = inject(UsageService);
  readonly nights = signal<Encounters | null>(null);
  private readonly faces = signal<readonly (string | undefined)[]>([]);
  private readonly majors = signal<readonly Card[]>([]);
  readonly cardBack = cardBack;
  /** On narrow screens the camera sees one page at a time. */
  readonly looking = signal<"left" | "right">("left");
  /** In two parts, so a long address only breaks at its sign. */
  readonly mail = computed(() => {
    const mail = this.api.user()?.email ?? "", at = mail.indexOf("@");
    return at < 0 ? [mail, ""] : [mail.slice(0, at), mail.slice(at)];
  });
  /** One place for each major arcana, in the order of the deck. */
  readonly places = computed(() => {
    const found = new Map(this.nights()?.found.map((x) => [x.card_id, x])), layout = layoutFor(this.kind()), { cards } = layout;
    const spots = cardSpots(this.majors().length, layout);
    return this.majors().map(({ id }, i) => {
      const card = found.get(id), s = spots[i];
      return {
        id, face: this.faces()[i],
        label: card && `${card.name}, ${day.format(new Date(card.night + "T00:00Z"))}`,
        x: (s.x - s.w / 2 - (cards.x - cards.w / 2)) / cards.w, y: (cards.y + cards.h / 2 - (s.y + s.h / 2)) / cards.h, w: s.w / cards.w, h: s.h / cards.h,
      };
    });
  });
  name = "";
  confirmation = "";

  constructor() {
    super();
    effect(() => {
      const ready = this.drawn(), pages = { name: this.api.user()?.name ?? "", total: this.majors().length, path: this.nights()?.found ?? [], faces: this.faces() };
      if (ready) this.scene?.show(pages);
    });
    effect(() => {
      this.drawn();
      const at = this.looking();
      this.scene?.look(at);
    });
    effect(() => {
      this.drawn();
      this.scene?.setTicket(this.diary, true, true);
    });
    void this.load();
    void this.loadNights();
  }
  readonly diary = "Abrir meu diário";
  protected async create(canvas: HTMLCanvasElement) {
    const { ProfileScene } = await import("./book/profile.scene");
    return new ProfileScene(canvas, "Arcana", this.still);
  }
  protected build(scene: ProfileScene) {
    return scene.build();
  }
  private async load() {
    try {
      this.name = (await this.api.profile()).name;
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
  /** The cards are an extra: without them the account works the same. */
  private async loadNights() {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const [nights, cards] = await Promise.all([
        this.api.request<Encounters>("/encounters?timezone=" + encodeURIComponent(zone)),
        this.api.request<Card[]>("/cards"),
      ]);
      const majors = cards.filter((c) => c.arcana === "major"), found = new Set(nights.found.map((x) => x.card_id));
      const faces = await Promise.all(majors.map((c) => (found.has(c.id) ? cardFront(c.id, c.name, false) : undefined)));
      this.majors.set(majors);
      this.faces.set(faces);
      this.nights.set(nights);
    } catch (e) {
      console.warn("The nights could not be loaded", e);
    }
  }
  /** The dialog opens over everything, with nothing typed in it. */
  sayGoodbye(open: boolean) {
    this.confirmation = "";
    this.error.set("");
    this.leaving.set(open);
    const { nativeElement } = this.farewell();
    if (open) nativeElement.showModal();
    else nativeElement.close();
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
  /** The link opens "Minhas compras", where the e-mail is confirmed. */
  async confirmMail() {
    await this.perform(async () => {
      await this.api.request("/auth/email-link", "POST");
      this.asked.set(true);
    });
  }
  async logout() {
    await this.perform(() => this.api.logout(true));
  }
  async remove() {
    if (!this.confirmation) return;
    await this.perform(async () => {
      await this.api.request("/auth/delete-account", "POST", { password: this.confirmation });
      this.api.clear();
      await this.router.navigate(["/"]);
    });
  }
}
