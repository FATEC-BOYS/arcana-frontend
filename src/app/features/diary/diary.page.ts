import { computed, Component, ElementRef, HostListener, inject, signal, viewChild } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import {
  ArcanaService,
  ApiError,
  errorText,
} from "../../core/api/arcana.service";
import { Journal, Reading } from "../../core/api/models";
import { cardBack, cardFront } from "../../shared/cards/card-art";
import { NamelessFigureComponent } from "../../shared/nameless/nameless-figure.component";
import { HostService } from "../../shared/host/host.service";
import { DraftAware } from "../../core/auth/unsaved-changes.guard";
interface Clipping {
  image: string;
  name: string;
  position: string;
  reversed: boolean;
}
const STICKERS = ["key", "seal-rose", "letter", "butterfly", "bow", "rose", "key-tilted", "ribbon", "letter-stamped", "seal-butterfly"];

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, DatePipe, NamelessFigureComponent],
  templateUrl: "./diary.page.html",
  styleUrl: "./diary.page.css",
})
export class DiaryPage implements DraftAware {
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
  private readonly leaf = viewChild<ElementRef<HTMLElement>>("leaf");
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
    void this.load();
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
    this.readings.set([]);
    try {
      let rows: Reading[];
      if (this.favorites()) {
        const entries = await this.api.request<Journal[]>(
          "/journal?favorites_only=true&limit=20&offset=" + this.offset(),
        );
        rows = await Promise.all(
          entries.map((entry) =>
            this.api.request<Reading>("/readings/" + entry.reading_id),
          ),
        );
      } else
        rows = await this.api.request<Reading[]>(
          "/readings?limit=20&offset=" + this.offset(),
        );
      if (ticket !== this.ticket) return;
      this.readings.set(rows);
      this.selectedIndex.set(0);
      if (rows.length) await this.select(0);
    } catch (e) {
      if (ticket === this.ticket) this.error.set(errorText(e));
    } finally {
      if (ticket === this.ticket) this.loading.set(false);
    }
  }
  async select(index: number) {
    if (this.saving() || index < 0 || index >= this.readings().length) return;
    if (index !== this.selectedIndex() && !this.confirmDiscard()) return;
    const noteTicket = ++this.noteTicket;
    this.turnPage(index - this.selectedIndex());
    this.selectedIndex.set(index);
    void this.paste(this.readings()[index], noteTicket);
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
  /** A loose sheet crosses the spine in the direction of the reading being opened. */
  private turnPage(delta: number) {
    const leaf = this.leaf()?.nativeElement;
    if (!delta || !leaf || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const turn = [
      { transform: "rotateY(0deg)", opacity: 1 },
      { transform: "rotateY(-172deg)", opacity: 1, offset: 0.86 },
      { transform: "rotateY(-180deg)", opacity: 0 },
    ];
    leaf.getAnimations().forEach((a) => a.cancel());
    leaf.animate(turn, {
      duration: 900,
      easing: "cubic-bezier(.45,.05,.3,1)",
      direction: delta > 0 ? "normal" : "reverse",
    });
  }
  private async paste(reading: Reading, ticket: number) {
    this.clippings.set([]);
    this.turned.set(new Set());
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
  }
  turnCard(index: number) {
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
