import { Component, computed, DestroyRef, effect, ElementRef, HostListener, inject, signal, untracked, viewChild } from "@angular/core";
import { FineComponent } from "../../shared/ui/fine.component";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  ArcanaService,
  ApiError,
  errorText,
} from "../../core/api/arcana.service";
import { Journal, Message, Reading } from "../../core/api/models";
import { UsageService } from "../../core/usage/usage.service";
import { DraftAware } from "../../core/auth/unsaved-changes.guard";
import { CareNoteComponent } from "../../shared/care/care-note.component";
import { careFor } from "../../shared/care/guard";
import { NamelessFigureComponent } from "../../shared/nameless/nameless-figure.component";
import { cardBack, cardFront } from "../../shared/cards/card-art";
import { TablePage } from "../../shared/book/table.page";
import { TITLE } from "../home/home.script";
import type { ReadingScene } from "./table/reading.scene";
import { QUESTION_MAX, TextCountComponent } from "../../shared/ui/text-count.component";
import { Drafts } from "../../core/auth/unsaved-changes.guard";
import { TopBarComponent } from "../../shared/ui/top-bar.component";
import { VeilComponent } from "../../shared/ui/veil.component";
/** From how many questions left the conversation starts to count them. */
const FEW = 5;
/** What the letter is showing. */
type Side = "Carta" | "Conversa" | "Notas";

@Component({
  standalone: true,
  imports: [FineComponent, TopBarComponent, VeilComponent, TextCountComponent, CareNoteComponent, NamelessFigureComponent, FormsModule, DatePipe],
  templateUrl: "./reading-room.page.html",
  styleUrls: ["../../shared/book/table.page.css", "./reading-room.page.css"],
})
export class ReadingRoomPage extends TablePage<ReadingScene> implements DraftAware {
  readonly questionMax = QUESTION_MAX;
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly reading = signal<Reading | null>(null);
  readonly messages = signal<Message[]>([]);
  readonly revealed = signal<number[]>([]);
  readonly usage = inject(UsageService);
  /** Questions that can still be asked here, told only when they are few, and what ends first: the day or this conversation. */
  readonly left = computed(() => {
    const most = this.usage.perReading();
    const here = most === undefined ? Infinity : Math.max(0, most - this.messages().length);
    const today = this.usage.message()?.remaining ?? Infinity, count = Math.min(here, today);
    return count <= FEW ? { count, today: today < here } : null;
  });
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly noteLoading = signal(true);
  readonly error = signal("");
  readonly actionError = signal("");
  readonly notice = signal("");
  readonly confirmDelete = signal(false);
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>("deleteDialog");
  note = "";
  favorite = false;
  question = "";
  messageKey = "";
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private id = "";
  private savedNote = "";
  private savedFavorite = false;
  readonly title = TITLE;
  readonly cardBack = cardBack;
  /** Faces of the cards, painted once for each reading. */
  readonly faces = signal<string[]>([]);
  readonly side = signal<Side>("Carta");
  /** On narrow screens the camera sees the cards or the letter. */
  /** A long question is shown cut, with an ellipsis, until the person asks for all of it. */
  readonly whole = signal(false);
  readonly looking = signal<"cards" | "letter">("cards");
  readonly opened = signal(false);
  /** The card that is in front of the table, if one is. */
  readonly shown = signal<number | null>(null);
  readonly caption = computed(() => {
    const at = this.shown(), card = at === null ? undefined : this.cards()[at];
    return card ? { position: card.position, words: (card.name + (card.reversed ? ", invertida" : "")).split(" ") } : null;
  });
  /** Cards to turn; the portrait keeps its arcana in a drawing. */
  readonly cards = computed(() => {
    const r = this.reading();
    return r?.kind === "tarot" && r.facts.spread !== "portrait" ? r.facts.cards ?? [] : [];
  });
  readonly sealed = computed(() => !!this.reading()?.result && !!this.cards().length && !this.opened());
  /** The envelope is still over the letter: its text waits until it leaves. */
  readonly covered = signal(false);
  readonly sides = computed<Side[]>(() =>
    !this.reading() || this.sealed() ? [] : this.reading()!.result ? ["Carta", "Conversa", "Notas"] : ["Carta", "Notas"],
  );
  readonly action = computed(() => (this.sealed() ? "Abrir a carta" : this.reading() && this.kind() === "tall" ? "Ler a carta" : ""));

  constructor() {
    super();
    inject(Drafts).watch(this, inject(DestroyRef));
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      clearTimeout(this.timer);
    });
    effect(() => {
      const faces = this.faces(), drawn = this.drawn(), id = this.dealt();
      if (drawn && id) untracked(() => void this.deal(faces));
    });
    effect(() => {
      this.drawn();
      const sealed = this.sealed(), moving = this.scene?.seal(sealed);
      if (sealed || !moving) this.covered.set(sealed);
      else void moving.then(() => this.covered.set(this.sealed()));
    });
    effect(() => {
      this.drawn();
      this.scene?.setTabs(this.sides(), this.sides().indexOf(this.side()));
    });
    effect(() => {
      this.drawn();
      const action = this.action();
      this.scene?.setTicket(action, !!action, !!action);
    });
    effect(() => {
      this.drawn();
      const at = this.looking();
      this.scene?.look(at);
    });
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.deleteDialog()?.nativeElement.close();
      this.confirmDelete.set(false);
      this.id = params.get("id") || "";
      this.generation++;
      clearTimeout(this.timer);
      this.reading.set(null);
      this.messages.set([]);
      this.revealed.set([]);
      this.shown.set(null);
      this.faces.set([]);
      this.dealt.set("");
      this.opened.set(false);
      this.side.set("Carta");
      this.looking.set("cards");
      this.note = "";
      this.favorite = false;
      this.savedNote = "";
      this.savedFavorite = false;
      this.noteLoading.set(true);
      this.question = "";
      this.error.set("");
      void this.load(true, this.generation);
    });
  }
  /** Reading whose faces are ready to be dealt. */
  private readonly dealt = signal("");
  protected async create(canvas: HTMLCanvasElement) {
    const { ReadingScene } = await import("./table/reading.scene");
    return new ReadingScene(canvas, this.title, this.still);
  }
  protected build(scene: ReadingScene) {
    return scene.build();
  }
  private async deal(faces: readonly string[]) {
    const cards = this.cards();
    await this.scene?.deal(
      { cards: cards.map((c, i) => ({ image: faces[i], position: c.position })), drawing: !cards.length },
      this.api.user()?.name.trim().split(/\s+/)[0] ?? "",
    );
  }
  /** Paints the faces of a reading that has just arrived. */
  private async prepare(ticket: number) {
    const faces = await Promise.all(this.cards().map((c) => cardFront(c.card_id, c.name, c.reversed)));
    if (!this.alive || ticket !== this.generation) return;
    this.faces.set(faces);
    this.dealt.set(this.id);
  }
  openLetter() {
    this.scene?.dismiss();
    this.opened.set(true);
    this.looking.set("letter");
  }
  turnTo(side: Side) {
    this.side.set(side);
    this.closeDelete();
  }
  openDelete() {
    const dialog = this.deleteDialog()?.nativeElement;
    if (!dialog || dialog.open || this.busy()) return;
    this.actionError.set("");
    this.confirmDelete.set(true);
    dialog.showModal();
  }
  closeDelete() {
    if (this.busy()) return;
    this.deleteDialog()?.nativeElement.close();
    this.confirmDelete.set(false);
  }
  cancelDelete(event: Event) {
    if (this.busy()) event.preventDefault();
  }
  awaitingMessage() {
    return this.messages().some(
      (m) => m.status === "pending" || m.status === "processing",
    );
  }
  reveal(index: number) {
    this.scene?.reveal(index, (on) => this.shown.set(on ? index : null));
    this.revealed.update((items) =>
      items.includes(index) ? items : [...items, index],
    );
  }
  async reload() {
    clearTimeout(this.timer);
    await this.load(!this.reading(), ++this.generation);
  }
  private async load(initial: boolean, ticket: number) {
    if (initial) this.loading.set(true);
    try {
      const [reading, messages] = await Promise.all([
        this.api.request<Reading>("/readings/" + this.id),
        this.api.request<Message[]>("/readings/" + this.id + "/messages"),
      ]);
      if (!this.alive || ticket !== this.generation) return;
      // What failed by our fault was given back.
      if (!initial && reading.status === "failed" && this.reading()?.status !== "failed") void this.usage.refresh();
      this.reading.set(reading);
      this.messages.set(messages);
      this.error.set("");
      if (initial) {
        // Help comes before the cards.
        if (careFor(reading.error_code)) this.looking.set("letter");
        void this.prepare(ticket).catch((e) => this.actionError.set(errorText(e)));
        try {
          const entry = await this.api.request<Journal>("/journal/" + this.id);
          if (!this.alive || ticket !== this.generation) return;
          this.note = entry.note;
          this.favorite = entry.favorite;
        } catch (e) {
          if (this.alive && ticket === this.generation && !(e instanceof ApiError && e.status === 404))
            this.actionError.set(errorText(e));
        } finally {
          if (this.alive && ticket === this.generation) {
            this.savedNote = this.note;
            this.savedFavorite = this.favorite;
            this.noteLoading.set(false);
          }
        }
      }
      if (
        this.alive &&
        ticket === this.generation &&
        (["pending", "processing"].includes(reading.status) ||
          this.awaitingMessage())
      )
        this.timer = setTimeout(() => void this.load(false, ticket), 2500);
    } catch (e) {
      if (this.alive && ticket === this.generation)
        this.error.set(errorText(e));
    } finally {
      if (ticket === this.generation) this.loading.set(false);
    }
  }
  private async attempt(fn: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set("");
    this.notice.set("");
    try {
      await fn();
    } catch (e) {
      this.actionError.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
  async retry(messageId?: string) {
    await this.attempt(async () => {
      await this.api.request(
        "/readings/" +
          this.id +
          (messageId ? "/messages/" + messageId : "") +
          "/retry",
        "POST",
      );
      await this.reload();
    });
  }
  async send() {
    if (this.awaitingMessage() || this.question.trim().length < 5) return;
    await this.attempt(async () => {
      this.messageKey ||= crypto.randomUUID();
      await this.api.request(
        "/readings/" + this.id + "/messages",
        "POST",
        { question: this.question.trim() },
        this.messageKey,
      );
      this.question = "";
      this.messageKey = "";
      await this.reload();
    });
  }
  async saveNote() {
    await this.attempt(async () => {
      await this.api.request("/journal/" + this.id, "PUT", {
        note: this.note,
        favorite: this.favorite,
      });
      this.savedNote = this.note;
      this.savedFavorite = this.favorite;
      this.notice.set("Sua página foi guardada.");
    });
  }
  async remove() {
    if (!this.confirmDelete()) return;
    await this.attempt(async () => {
      await this.api.request("/readings/" + this.id, "DELETE");
      // Confirming deletion also explicitly discards the notes for this reading.
      this.savedNote = this.note;
      this.savedFavorite = this.favorite;
      this.deleteDialog()?.nativeElement.close();
      this.confirmDelete.set(false);
      await this.router.navigate(["/app/diario"]);
    });
  }
  hasUnsavedChanges() {
    return (
      !this.noteLoading() &&
      (this.note !== this.savedNote || this.favorite !== this.savedFavorite)
    );
  }
  @HostListener("window:beforeunload", ["$event"])
  protectDraft(event: BeforeUnloadEvent) {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }
  readonly care = careFor;
  failure(code: string | null) {
    return code === "llm_not_configured" || code === "ai_release_not_approved"
      ? "A interpretação ainda não está disponível neste ambiente. Sua leitura está salva."
      : code === "provider_daily_budget_exhausted"
        ? "O limite diário de interpretações foi atingido. Sua leitura está salva; tente amanhã."
        : code === "worker_retry_limit"
        ? "O limite de tentativas desta leitura foi atingido."
        : "Não foi possível concluir a interpretação. Sua leitura permanece salva.";
  }
}
