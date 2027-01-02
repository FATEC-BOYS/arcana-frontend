import { Component, computed, DestroyRef, effect, HostListener, inject, signal, untracked } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import {
  ArcanaService,
  ApiError,
  errorText,
} from "../../core/api/arcana.service";
import { Journal, Reading } from "../../core/api/models";
import { filmFrames } from "../../shared/book/measures";
import { TablePage } from "../../shared/book/table.page";
import { artOf, cardBack, cardFront } from "../../shared/cards/card-art";
import { NamelessFigureComponent } from "../../shared/nameless/nameless-figure.component";
import { HostService } from "../../shared/host/host.service";
import { PLACES, TITLE } from "../home/home.script";
import type { DiaryScene, DiarySpread } from "./book/diary.scene";
import { cardSpots, layoutFor, Spread } from "./book/layout";
import { DraftAware } from "../../core/auth/unsaved-changes.guard";
import { Drafts } from "../../core/auth/unsaved-changes.guard";
import { TopBarComponent } from "../../shared/ui/top-bar.component";
import { VeilComponent } from "../../shared/ui/veil.component";
interface Clipping {
  image: string;
  name: string;
  position: string;
  reversed: boolean;
}
/** The same places of the home, with the way back to it where the diary was. */
const HERE = "/app/diario";
const FILM = PLACES.map((p) =>
  p.path === HERE ? { name: "Início", image: "images/ritual/salon.webp", focus: "47% 30%", path: "/", query: undefined } : { ...p, path: p.inside ?? p.path },
);
/** Tickets on each page of the index, and readings asked from the API at a time. */
const ROWS = 5, LEAF = ROWS * 2;
const TABS = ["Todas", "Favoritas", "Índice"];
const STICKERS = ["key", "seal-rose", "letter", "butterfly", "bow", "rose", "key-tilted", "ribbon", "letter-stamped", "seal-butterfly"];

@Component({
  standalone: true,
  imports: [TopBarComponent, VeilComponent, RouterLink, FormsModule, DatePipe, NamelessFigureComponent],
  templateUrl: "./diary.page.html",
  styleUrls: ["../../shared/book/table.page.css", "./diary.page.css"],
})
export class DiaryPage extends TablePage<DiaryScene> implements DraftAware {
  private readonly api = inject(ArcanaService);
  readonly host = inject(HostService).host;
  readonly readings = signal<Reading[]>([]);
  readonly selectedIndex = signal(0);
  /** The two stickers of the open page, always the same ones for the same reading. */
  readonly stickers = computed(() => {
    const id = this.readings()[this.selectedIndex()]?.id ?? "";
    const first = [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
    return [first, first + 3].map((n) => `images/diary/${STICKERS[n % STICKERS.length]}.webp`);
  });
  /** The reading whose long question is shown whole; the others are cut with an ellipsis. */
  readonly whole = signal("");
  readonly favorites = signal(false);
  readonly offset = signal(0);
  readonly loading = signal(true);
  readonly noteLoading = signal(false);
  readonly saving = signal(false);
  readonly error = signal("");
  readonly notice = signal("");
  /** Cards of the open reading, pasted on the page. */
  readonly clippings = signal<Clipping[]>([]);
  readonly cardBack = cardBack;
  readonly turned = signal<ReadonlySet<number>>(new Set());
  /** Drawing of the sky, in the readings of a birth chart. */
  readonly sky = signal("");
  readonly places = FILM;
  readonly tabs = TABS;
  readonly title = TITLE;
  readonly leafSize = LEAF;
  readonly artOf = artOf;
  readonly index = signal(false);
  /** On narrow screens the camera sees one page at a time. */
  readonly looking = signal<"left" | "right">("left");
  readonly hovered = signal(-1);
  /** While the leaf crosses the book nothing is written on the pages. */
  readonly turning = signal(false);
  readonly spread = computed<Spread>(() => (this.index() ? "index" : this.readings().length ? "reading" : "empty"));
  readonly frames = computed(() => filmFrames(this.places.length, layoutFor(this.kind()).film));
  readonly halves = computed(() => {
    const rows = this.readings().map((reading, i) => ({ reading, i }));
    return [rows.slice(0, ROWS), rows.slice(ROWS)];
  });
  readonly activeTab = computed(() => (this.index() ? 2 : this.favorites() ? 1 : 0));
  readonly cardBoxes = computed(() => {
    const layout = layoutFor(this.kind()), { cards } = layout;
    return cardSpots(this.clippings().length, layout).map((s) => ({
      x: (s.x - s.w / 2 - (cards.x - cards.w / 2)) / cards.w,
      y: (cards.y + cards.h / 2 - (s.y + s.h / 2)) / cards.h,
      w: s.w / cards.w,
      h: s.h / cards.h,
    }));
  });
  note = "";
  favorite = false;
  private ticket = 0;
  private noteTicket = 0;
  private savedNote = "";
  private savedFavorite = false;
  selected(): Reading | null {
    return this.readings()[this.selectedIndex()] || null;
  }
  constructor() {
    super();
    inject(Drafts).watch(this, inject(DestroyRef));
    inject(DestroyRef).onDestroy(() => this.showSky(null));
    effect(() => {
      if (this.drawn()) untracked(() => void this.show(0));
    });
    effect(() => {
      this.drawn();
      this.scene?.setTabs(this.tabs, this.activeTab());
    });
    effect(() => {
      this.drawn();
      const open = this.spread() === "reading" && !this.saving();
      this.scene?.setCorners(open && this.selectedIndex() > 0, open && this.selectedIndex() < this.readings().length - 1);
    });
    effect(() => {
      this.drawn();
      const at = this.looking();
      this.scene?.look(at);
    });
    effect(() => {
      this.drawn();
      const at = this.hovered();
      this.scene?.shine(at);
    });
    void this.load();
  }
  protected async create(canvas: HTMLCanvasElement) {
    const { DiaryScene } = await import("./book/diary.scene");
    return new DiaryScene(canvas, this.title, this.still);
  }
  protected build(scene: DiaryScene) {
    return scene.build(this.places, this.host().portrait);
  }
  /** Opens the spread of now; `delta` is the side to which the leaf goes, and zero changes the pages in place. */
  private async show(delta: number) {
    if (!this.scene) return this.turning.set(false);
    const ticket = ++this.turnTicket, kind = this.spread();
    const spread: DiarySpread = {
      kind,
      cards: kind === "reading" ? this.clippings() : [],
      stickers: kind === "reading" ? this.stickers() : [],
      ticket: kind === "reading" ? this.reopen : kind === "empty" && !this.loading() && !this.error() ? this.start() : "",
    };
    this.turning.set(true);
    await this.scene.turnTo(spread, this.book() === "open" ? delta : 0);
    if (ticket === this.turnTicket) this.turning.set(false);
  }
  readonly reopen = "Reabrir esta leitura";
  readonly start = computed(() => (this.favorites() ? "Fazer uma leitura" : "Minha primeira leitura"));
  private turnTicket = 0;
  choose(tab: number) {
    if (tab === 2) return this.openIndex();
    const favorites = tab === 1;
    if (favorites !== this.favorites()) return this.filter(favorites);
    if (this.index()) this.closeIndex();
  }
  private openIndex() {
    if (this.index()) return;
    this.turning.set(!!this.scene);
    this.index.set(true);
    this.looking.set("left");
    void this.show(-1);
  }
  private closeIndex() {
    this.turning.set(!!this.scene);
    this.index.set(false);
    void this.show(1);
  }
  /** From the index to one of its readings. */
  async pick(index: number) {
    if (index === this.selectedIndex()) return this.closeIndex();
    if (this.saving() || !this.confirmDiscard()) return;
    this.note = this.savedNote;
    this.favorite = this.savedFavorite;
    this.index.set(false);
    await this.select(index, 1);
  }
  statusLabel(status: string) {
    return (
      (
        {
          pending: "Em preparação",
          processing: "Interpretando",
          completed: "Leitura concluída",
          failed: "Interpretação indisponível",
        } as Record<string, string>
      )[status] || status
    );
  }
  hasUnsavedChanges() {
    return (
      !!this.selected() &&
      !this.noteLoading() &&
      (this.note !== this.savedNote || this.favorite !== this.savedFavorite)
    );
  }
  @HostListener("window:beforeunload", ["$event"])
  protectDraft(event: BeforeUnloadEvent) {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }
  private confirmDiscard() {
    return (
      !this.hasUnsavedChanges() ||
      window.confirm("Você tem anotações não salvas. Descartar as alterações?")
    );
  }
  filter(value: boolean) {
    if (this.saving() || !this.confirmDiscard()) return;
    this.favorites.set(value);
    this.index.set(false);
    this.offset.set(0);
    void this.load(true);
  }
  paginate(delta: number) {
    if (this.saving() || !this.confirmDiscard()) return;
    this.offset.update((value) => Math.max(0, value + delta));
    void this.load(true);
  }
  async load(force = false) {
    if (this.saving() || (!force && !this.confirmDiscard())) return;
    const ticket = ++this.ticket;
    this.loading.set(true);
    this.error.set("");
    this.turning.set(!!this.scene);
    this.readings.set([]);
    this.selectedIndex.set(0);
    try {
      let rows: Reading[];
      if (this.favorites()) {
        const entries = await this.api.request<Journal[]>(
          "/journal?favorites_only=true&limit=" + LEAF + "&offset=" + this.offset(),
        );
        rows = await Promise.all(
          entries.map((entry) =>
            this.api.request<Reading>("/readings/" + entry.reading_id),
          ),
        );
      } else
        rows = await this.api.request<Reading[]>(
          "/readings?limit=" + LEAF + "&offset=" + this.offset(),
        );
      if (ticket !== this.ticket) return;
      this.readings.set(rows);
      if (rows.length) await this.select(0, force ? 1 : 0);
    } catch (e) {
      if (ticket === this.ticket) this.error.set(errorText(e));
    } finally {
      if (ticket === this.ticket) {
        this.loading.set(false);
        if (!this.readings().length) void this.show(force ? 1 : 0);
      }
    }
  }
  async select(index: number, delta = index - this.selectedIndex()) {
    if (this.saving() || index < 0 || index >= this.readings().length) return;
    if (index !== this.selectedIndex() && !this.confirmDiscard()) return;
    const noteTicket = ++this.noteTicket;
    this.turning.set(!!this.scene);
    this.looking.set("left");
    this.selectedIndex.set(index);
    void this.paste(this.readings()[index], noteTicket, delta);
    this.note = "";
    this.favorite = false;
    this.savedNote = "";
    this.savedFavorite = false;
    this.notice.set("");
    this.noteLoading.set(true);
    const id = this.selected()!.id;
    try {
      const entry = await this.api.request<Journal>("/journal/" + id);
      if (noteTicket === this.noteTicket && this.selected()?.id === id) {
        this.note = entry.note;
        this.favorite = entry.favorite;
      }
    } catch (e) {
      if (noteTicket === this.noteTicket && !(e instanceof ApiError && e.status === 404))
        this.error.set(errorText(e));
    } finally {
      if (noteTicket === this.noteTicket && this.selected()?.id === id) {
        this.savedNote = this.note;
        this.savedFavorite = this.favorite;
        this.noteLoading.set(false);
      }
    }
  }
  private async paste(reading: Reading, ticket: number, delta: number) {
    this.clippings.set([]);
    this.turned.set(new Set());
    this.showSky(reading.facts.chart?.svg ?? null);
    // The portrait holds every major arcana: its figure is drawn instead of a pile of cards.
    const draws = reading.facts.spread === "portrait" ? [] : reading.facts.cards ?? [];
    try {
      const clippings = await Promise.all(
        draws.map(async (d) => ({
          image: await cardFront(d.card_id, d.name, d.reversed),
          name: d.name,
          position: d.position,
          reversed: d.reversed,
        })),
      );
      if (ticket === this.noteTicket) this.clippings.set(clippings);
    } catch (e) {
      if (ticket === this.noteTicket) this.error.set(errorText(e));
    }
    if (ticket === this.noteTicket) await this.show(delta);
  }
  /** The drawing is shown as an image, never as markup of the page. */
  private showSky(svg: string | null) {
    if (this.sky()) URL.revokeObjectURL(this.sky());
    this.sky.set(svg ? URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })) : "");
  }
  turnCard(index: number) {
    void this.scene?.flip(index, !this.turned().has(index));
    this.turned.update((set) => {
      const next = new Set(set);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  }
  async save() {
    const reading = this.selected();
    if (!reading || this.saving()) return;
    this.saving.set(true);
    this.error.set("");
    try {
      const submittedNote = this.note;
      const submittedFavorite = this.favorite;
      await this.api.request("/journal/" + reading.id, "PUT", {
        note: submittedNote,
        favorite: submittedFavorite,
      });
      this.savedNote = submittedNote;
      this.savedFavorite = submittedFavorite;
      this.notice.set("Sua página foi guardada.");
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.saving.set(false);
    }
  }
}
