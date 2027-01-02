import { DatePipe } from "@angular/common";
import { Component, computed, effect, inject, signal, untracked } from "@angular/core";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Card, Encounter, Encounters } from "../../core/api/models";
import { TablePage } from "../../shared/book/table.page";
import { cardBack, cardFront } from "../../shared/cards/card-art";
import { TITLE } from "../home/home.script";
import type { DeckScene, PileName, Piles } from "./table/deck.scene";
import { CardGalleryComponent } from "./gallery.component";
import { TopBarComponent } from "../../shared/ui/top-bar.component";
import { VeilComponent } from "../../shared/ui/veil.component";

/** Parts of the deck: every card, the major arcana and the four suits. */
const PARTS = [
  { name: "Todas", has: () => true },
  { name: "Maiores", has: (c: Card) => c.arcana === "major" },
  { name: "Copas", has: (c: Card) => c.suit === "cups" },
  { name: "Paus", has: (c: Card) => c.suit === "wands" },
  { name: "Espadas", has: (c: Card) => c.suit === "swords" },
  { name: "Ouros", has: (c: Card) => c.suit === "pentacles" },
] as const;
type View = "pile" | "spread";
const VIEW_KEY = "arcana.deck-view";
/** The way of seeing the deck that the person chose last time, when the browser keeps it. */
function remembered(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === "spread" ? "spread" : "pile";
  } catch {
    return "pile";
  }
}
const SIDES = ["Essência", "Amor", "Trabalho"] as const;
/** How far a card is pulled, in pixels, before it counts as a drag and before it changes pile. */
const DRAG = 8, LEAVE = 56;
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");

@Component({
  standalone: true,
  imports: [TopBarComponent, VeilComponent, CardGalleryComponent, DatePipe],
  templateUrl: "./library.page.html",
  styleUrls: ["../../shared/book/table.page.css", "./library.page.css"],
  host: {
    "(document:keydown.arrowright)": "key($event, 1)",
    "(document:keydown.arrowleft)": "key($event, -1)",
  },
})
export class LibraryPage extends TablePage<DeckScene> {
  private readonly api = inject(ArcanaService);
  readonly title = TITLE;
  readonly cardBack = cardBack;
  readonly parts = PARTS;
  readonly sides = SIDES;
  readonly names = PARTS.map((p) => p.name);
  readonly view = signal<View>(remembered());
  readonly signedIn = this.api.signedIn;
  readonly cards = signal<Card[]>([]);
  readonly loading = signal(true);
  readonly error = signal("");
  readonly part = signal(0);
  /** Place of each card after it was shuffled; in order while it is null. */
  readonly mixed = signal<Map<string, number> | null>(null);
  readonly order = computed(() => {
    const mixed = this.mixed(), cards = this.cards().filter(PARTS[this.part()].has);
    return mixed ? cards.sort((a, b) => mixed.get(a.id)! - mixed.get(b.id)!) : cards;
  });
  readonly index = signal(0);
  readonly reversed = signal(false);
  readonly card = computed<Card | undefined>(() => this.order()[this.index()]);
  readonly side = signal(0);
  readonly text = computed(() => {
    const card = this.card();
    if (!card) return "";
    return [this.reversed() ? card.reversed : card.meaning, card.love, card.work][this.side()];
  });
  readonly query = signal("");
  readonly results = computed(() => {
    const query = plain(this.query().trim());
    if (!query) return [];
    const named = this.cards().filter((c) => plain(c.name).includes(query));
    const told = this.cards().filter((c) => !named.includes(c) && [c.meaning, c.reversed, c.love, c.work].some((t) => plain(t).includes(query)));
    return [...named, ...told];
  });
  /** Nights in which the arcana found the person. */
  readonly nights = signal<readonly Encounter[]>([]);
  readonly met = computed(() => this.nights().find((x) => x.card_id === this.card()?.id));
  /** Face of the card for the version without 3D. */
  readonly face = signal("");

  constructor() {
    super();
    void this.load();
    if (this.signedIn()) void this.meet();
    effect(() => {
      if (this.drawn() && this.cards().length) untracked(() => this.start(false));
    });
    effect(() => {
      this.drawn();
      this.scene?.setTabs(this.card() && !this.query().trim() ? SIDES : [], this.side());
    });
    effect(() => {
      this.drawn();
      this.scene?.setTabs(PARTS.map((p) => p.name), this.part(), "suits");
    });
    effect(() => {
      this.drawn();
      this.scene?.setTicket("Embaralhar", !!this.cards().length, true);
    });
    effect(() => {
      const card = this.card(), reversed = this.reversed();
      if (card && this.book() === "flat") void this.image(card, reversed).then((src) => this.card() === card && this.reversed() === reversed && this.face.set(src));
    });
  }
  async load() {
    this.loading.set(true);
    this.error.set("");
    try {
      this.cards.set(await this.api.request<Card[]>("/cards", "GET", undefined, undefined, false));
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }
  /** The seals are an extra: without them the deck works the same. */
  private async meet() {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      this.nights.set((await this.api.request<Encounters>("/encounters?timezone=" + encodeURIComponent(zone))).found);
    } catch (e) {
      console.warn("The nights could not be loaded", e);
    }
  }

  protected async create(canvas: HTMLCanvasElement) {
    const { DeckScene } = await import("./table/deck.scene");
    return new DeckScene(canvas, this.title, this.still);
  }
  protected build(scene: DeckScene) {
    return scene.build();
  }

  protected override wanted() {
    return this.view() === "pile";
  }
  /** The table is only laid, and only drawn, while it is seen. */
  see(view: View) {
    if (view === this.view()) return;
    this.view.set(view);
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // Without storage the choice lasts as long as the page.
    }
    if (this.scene) this.scene.paused = view === "spread";
    if (view === "pile") {
      if (!this.scene && this.book() === "closed") void this.lay();
      else this.scene?.refresh();
    }
  }

  private image(card: Card, reversed = false) {
    return cardFront(card.id, card.name, reversed);
  }
  private piles(): Piles {
    const order = this.order(), i = this.index(), under = order[i - 1];
    return { deck: order.length - i - 1, open: i + 1, top: this.image(order[i], this.reversed()), under: under && this.image(under) };
  }
  private show(index: number) {
    this.index.set(index);
    this.reversed.set(false);
    // The next face is painted while the person reads this one.
    const next = this.order()[index + 1];
    if (next) void this.image(next);
  }
  /** Joins the deck and turns its first card. */
  private start(mixed: boolean) {
    this.show(0);
    void this.scene?.gather(this.order().length, mixed);
    void this.scene?.forward(this.piles());
  }
  next() {
    if (this.index() + 1 >= this.order().length) return this.scene?.release();
    this.show(this.index() + 1);
    void this.scene?.forward(this.piles());
  }
  previous() {
    if (!this.index()) return this.scene?.release();
    this.show(this.index() - 1);
    void this.scene?.backward(this.piles());
  }
  turn() {
    this.reversed.update((x) => !x);
    this.side.set(0);
    void this.scene?.turn(this.piles());
  }
  choosePart(part: number) {
    this.part.set(part);
    this.query.set("");
    this.start(false);
  }
  shuffle() {
    const places = crypto.getRandomValues(new Uint32Array(this.cards().length));
    this.mixed.set(new Map(this.cards().map((c, i) => [c.id, places[i]])));
    this.query.set("");
    this.start(true);
  }
  sort() {
    this.mixed.set(null);
    this.start(false);
  }
  pick(card: Card) {
    this.query.set("");
    if (!this.order().includes(card)) this.part.set(0);
    const from = this.index(), to = this.order().indexOf(card);
    if (to === from) return;
    this.show(to);
    void this.scene?.pick(this.piles(), to > from ? "deck" : "open", to > from ? this.order().length - to : to + 1);
  }
  found(count: number) {
    return count > 1 ? `${count} cartas encontradas` : count ? "1 carta encontrada" : "Nenhuma carta encontrada";
  }
  key(e: Event, way: number) {
    if (this.view() === "spread" || e.target instanceof HTMLInputElement || !this.card()) return;
    if (way > 0) this.next();
    else this.previous();
  }

  /** A card can be pulled from one pile to the other, or just touched. */
  private pull?: { pile: PileName; x: number; y: number; dx: number; moving: boolean };
  private dragged = false;
  press(e: PointerEvent, pile: PileName) {
    this.dragged = false;
    if (this.scene && e.isPrimary && !e.button) this.pull = { pile, x: e.clientX, y: e.clientY, dx: 0, moving: false };
  }
  move(e: PointerEvent) {
    const pull = this.pull, scene = this.scene;
    if (!pull || !scene) return;
    pull.dx = e.clientX - pull.x;
    const dy = e.clientY - pull.y;
    if (!pull.moving) {
      if (Math.hypot(pull.dx, dy) < DRAG || !scene.quiet) return;
      const next = this.order()[this.index() + 1];
      if (!scene.grab(pull.pile, next && this.image(next))) return;
      pull.moving = this.dragged = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    scene.drag(pull.dx * scene.pixel, -dy * scene.pixel);
  }
  letGo(cancelled = false) {
    const pull = this.pull;
    this.pull = undefined;
    if (!pull?.moving) return;
    if (!cancelled && pull.pile === "deck" && pull.dx > LEAVE) this.next();
    else if (!cancelled && pull.pile === "open" && pull.dx < -LEAVE) this.previous();
    else this.scene?.release();
  }
  touch(pile: PileName) {
    if (this.dragged) return;
    if (pile === "deck") this.next();
    else this.turn();
  }
}
