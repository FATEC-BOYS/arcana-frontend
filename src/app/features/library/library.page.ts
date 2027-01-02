import { DatePipe } from "@angular/common";
import { FineComponent } from "../../shared/ui/fine.component";
import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Card, Encounter, Encounters } from "../../core/api/models";
import { cardFront } from "../../shared/cards/card-art";
import { numeralOf } from "../../shared/cards/card-ranks";
import { CardFaceComponent } from "../../shared/ui/card-face.component";
import { TornPaperComponent } from "../../shared/ui/torn-paper.component";
import { TopBarComponent } from "../../shared/ui/top-bar.component";
import { CardFanComponent, Slot } from "./card-fan.component";

/** The chapters of the deck, with the words that the page says about each one. */
const SUITS = [
  { name: "Maiores", about: [], kind: "Arcano Maior", has: (c: Card) => c.arcana === "major", art: "images/cards/major-19.webp" },
  { name: "Copas", about: ["Água", "Emoções"], kind: "Arcano Menor", has: (c: Card) => c.suit === "cups", art: "images/cards/suits/cups-pip.webp" },
  { name: "Paus", about: ["Fogo", "Ação"], kind: "Arcano Menor", has: (c: Card) => c.suit === "wands", art: "images/cards/suits/wands-pip.webp" },
  { name: "Espadas", about: ["Ar", "Mente"], kind: "Arcano Menor", has: (c: Card) => c.suit === "swords", art: "images/cards/suits/swords-pip.webp" },
  { name: "Ouros", about: ["Terra", "Matéria"], kind: "Arcano Menor", has: (c: Card) => c.suit === "pentacles", art: "images/cards/suits/pentacles-pip.webp" },
] as const;
/** Results of a search that are shown at once. */
const SHOWN = 7;
const FLIGHT: KeyframeAnimationOptions = { duration: 560, easing: "cubic-bezier(.3, .6, .2, 1)" };
/** The card in sight stands on the table, a little askew. The style has the same place. */
const REST = "translate(0px, 0px) perspective(1000px) rotateX(0deg) rotate(-2deg) scale(1)";
/** The words of a text without accents, each one after a space, so a search matches from the start of a word. */
const words = (text: string) => " " + text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The deck on the table: one card in sight, the others open in a fan below it. */
@Component({
  standalone: true,
  imports: [FineComponent, CardFaceComponent, CardFanComponent, DatePipe, RouterLink, TopBarComponent, TornPaperComponent],
  templateUrl: "./library.page.html",
  styleUrl: "./library.page.css",
  host: {
    "(document:keydown.arrowright)": "key($event, 1)",
    "(document:keydown.arrowleft)": "key($event, -1)",
  },
})
export class LibraryPage {
  private readonly api = inject(ArcanaService);
  private readonly injector = inject(Injector);
  private readonly fan = viewChild(CardFanComponent);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>("stage");
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  readonly suits = SUITS;
  readonly cards = signal<readonly Card[]>([]);
  readonly loading = signal(true);
  readonly error = signal("");
  readonly suit = signal(0);
  readonly hand = computed(() => this.cards().filter(SUITS[this.suit()].has));
  readonly card = signal<Card | null>(null);
  /** The card in sight and, while it goes back, the one before it. */
  readonly seats = signal<readonly Card[]>([]);
  readonly details = signal(false);
  /** The court has no number. */
  readonly numeral = computed(() => {
    const card = this.card(), numeral = card ? numeralOf(card.id) : "";
    return numeral === "✦" ? "" : numeral;
  });
  readonly query = signal("");
  readonly results = computed(() => {
    const query = words(this.query());
    if (query === " ") return [];
    const has = (...texts: string[]) => texts.some((t) => words(t).includes(query));
    const named = this.cards().filter((c) => has(c.name, ...c.keywords));
    const told = this.cards().filter((c) => !named.includes(c) && has(c.meaning, c.reversed, c.love, c.work));
    return [...named, ...told];
  });
  readonly shown = computed(() => this.results().slice(0, SHOWN));
  /** Nights in which the arcana found the person. */
  private readonly nights = signal<readonly Encounter[]>([]);
  readonly met = computed(() => this.nights().find((x) => x.card_id === this.card()?.id));

  constructor() {
    void this.load();
    if (this.api.signedIn()) void this.meet();
  }
  async load() {
    this.loading.set(true);
    this.error.set("");
    try {
      this.cards.set(await this.api.request<Card[]>("/cards", "GET", undefined, undefined, false));
      const first = this.hand()[0] ?? null;
      this.card.set(first);
      this.seats.set(first ? [first] : []);
      // The first card of every suit is painted ahead, so a change of suit starts with its face.
      for (const suit of SUITS) {
        const card = this.cards().find(suit.has);
        if (card) cardFront(card.id, card.name, false).catch(() => undefined);
      }
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }
  /** The nights are an extra: without them the deck works the same. */
  private async meet() {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      this.nights.set((await this.api.request<Encounters>("/encounters?timezone=" + encodeURIComponent(zone))).found);
    } catch (e) {
      console.warn("The nights could not be loaded", e);
    }
  }

  count(suit: (typeof SUITS)[number]) {
    return this.cards().filter(suit.has).length;
  }
  chooseSuit(i: number) {
    if (i === this.suit()) return;
    const first = this.cards().find(SUITS[i].has);
    if (first) this.choose(first);
  }
  find(card: Card) {
    this.query.set("");
    this.choose(card);
  }
  /** Brings a card from the fan to the table; the one that was there goes back. */
  choose(card: Card) {
    const before = this.card();
    if (card === before) return;
    this.suit.set(SUITS.findIndex((s) => s.has(card)));
    this.card.set(card);
    if (this.still || !before) return this.seats.set([card]);
    this.seats.set([...this.seats().filter((c) => c !== card), card]);
    afterNextRender(() => {
      void this.lift(card);
      this.putBack(before);
    }, { injector: this.injector });
  }
  private seat(card: Card) {
    return this.stage().nativeElement.querySelector<HTMLElement>(`[data-card="${card.id}"]`);
  }
  /** The way from the table to a place of the fan. */
  private toward(slot: Slot) {
    const box = this.stage().nativeElement.getBoundingClientRect();
    return `translate(${slot.x - box.left - box.width / 2}px, ${slot.y - box.top - box.height / 2}px) perspective(${slot.eye}px) rotateX(${slot.lean}deg) rotate(${slot.angle}deg) scale(${slot.width / this.stage().nativeElement.offsetWidth})`;
  }
  /** From where the card is now, when it was still on its way. */
  private stop(seat: HTMLElement) {
    const flights = seat.getAnimations();
    const now = flights.length ? getComputedStyle(seat).transform : "";
    for (const flight of flights) flight.cancel();
    return now;
  }
  private async lift(card: Card) {
    const seat = this.seat(card), slot = this.fan()?.slot(card.id);
    if (!seat || !slot) return;
    const from = this.stop(seat) || this.toward(slot);
    seat.style.transform = from;
    // The card only leaves the fan with its face ready.
    await seat.querySelector("img")?.decode().catch(() => undefined);
    seat.style.transform = "";
    if (this.card() === card) seat.animate([{ transform: from }, { transform: REST }], FLIGHT);
  }
  private putBack(card: Card) {
    const seat = this.seat(card), slot = this.fan()?.slot(card.id);
    const leave = () => this.card() !== card && this.seats.update((all) => all.filter((c) => c !== card));
    if (!seat || !slot) return leave();
    const from = this.stop(seat) || REST;
    seat.animate([{ transform: from }, { transform: this.toward(slot) }], { ...FLIGHT, fill: "forwards" }).finished.then(leave, () => undefined);
  }

  key(e: Event, way: number) {
    if (e.target instanceof HTMLInputElement || document.querySelector("dialog[open]")) return;
    const next = this.hand()[this.hand().indexOf(this.card()!) + way];
    if (!next) return;
    e.preventDefault();
    this.choose(next);
  }
}
