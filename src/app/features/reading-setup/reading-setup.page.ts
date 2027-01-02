import { Component, computed, effect, inject, signal } from "@angular/core";
import { FineComponent } from "../../shared/ui/fine.component";
import { Router, RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Reading } from "../../core/api/models";
import { UsageService } from "../../core/usage/usage.service";
import { HostService } from "../../shared/host/host.service";
import { TablePage } from "../../shared/book/table.page";
import { QUESTION_MAX, TextCountComponent } from "../../shared/ui/text-count.component";
import { TITLE } from "../home/home.script";
import { THEMES } from "../ritual/ritual.script";
import { RitualStore } from "../ritual/ritual.store";
import type { SetupScene } from "./table/setup.scene";
import { TopBarComponent } from "../../shared/ui/top-bar.component";
import { VeilComponent } from "../../shared/ui/veil.component";

/** Smallest question the API accepts. */
const QUESTION_MIN = 5;
/** The spreads of the API, and how many cards each one takes. */
const SPREADS = [
  { id: "daily", name: "Uma carta", cards: 1, about: "Uma reflexão para hoje" },
  { id: "three_cards", name: "Três cartas", cards: 3, about: "O momento, a atenção e um caminho" },
] as const;
const IDEAS = THEMES.flatMap((theme) => theme.questions);
/** Who receives the envelope with the question. */
const TO = "Às cartas";

@Component({
  standalone: true,
  imports: [FineComponent, RouterLink, TopBarComponent, VeilComponent, TextCountComponent],
  templateUrl: "./reading-setup.page.html",
  styleUrls: ["../../shared/book/table.page.css", "./reading-setup.page.css"],
})
export class ReadingSetupPage extends TablePage<SetupScene> {
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  readonly title = TITLE;
  readonly usage = inject(UsageService);
  readonly host = inject(HostService).host;
  readonly questionMin = QUESTION_MIN;
  readonly questionMax = QUESTION_MAX;
  readonly spreads = SPREADS;
  readonly question = signal("");
  readonly spread = signal<(typeof SPREADS)[number]>(SPREADS[1]);
  readonly reversed = signal(true);
  readonly busy = signal(false);
  /** The note is inside its envelope. */
  readonly sealed = signal(false);
  readonly error = signal("");
  readonly ready = computed(() => !this.busy() && !this.usage.spent() && this.question().trim().length >= QUESTION_MIN);
  /** Nothing else can be asked today. The last one still on its way to the table is not in the past yet. */
  readonly resting = computed(() => this.usage.spent() && !this.busy());
  /** The ticket comes to the table only when there is a question to send. */
  readonly offered = computed(() => this.busy() || this.ready());
  readonly action = computed(() => (this.busy() ? "Abrindo sua mesa…" : "Abrir as cartas"));
  /** An idea never takes the place of what the person wrote. */
  readonly suggested = computed(() => !this.question() || IDEAS.includes(this.question()));
  private idea = Math.floor(Math.random() * IDEAS.length);
  private key = crypto.randomUUID();

  constructor() {
    super();
    // What was chosen in the salon before the account existed is already on the table.
    const brought = inject(RitualStore).take();
    if (brought) this.question.set(brought.question);
    effect(() => {
      this.drawn();
      void this.scene?.choose(this.spread().cards);
    });
    effect(() => {
      this.drawn();
      this.scene?.setTicket(this.action(), this.ready(), this.offered());
    });
  }
  protected async create(canvas: HTMLCanvasElement) {
    const { SetupScene } = await import("./table/setup.scene");
    return new SetupScene(canvas, this.title, this.still);
  }
  protected build(scene: SetupScene) {
    return scene.build(Math.max(...SPREADS.map((s) => s.cards)), TO);
  }

  write(question: string) {
    this.question.set(question);
    this.changed();
  }
  suggest() {
    this.idea = (this.idea + 1) % IDEAS.length;
    this.write(IDEAS[this.idea]);
  }
  choose(spread: (typeof SPREADS)[number]) {
    this.spread.set(spread);
    this.changed();
  }
  turnable(reversed: boolean) {
    this.reversed.set(reversed);
    this.changed();
  }
  /** The same request keeps its key when it is sent again; a different one gets a new key. */
  private changed() {
    this.key = crypto.randomUUID();
  }

  async send(e: Event) {
    e.preventDefault();
    if (!this.ready()) return;
    this.busy.set(true);
    this.error.set("");
    this.sealed.set(!!this.scene);
    const closing = this.scene?.close(true);
    try {
      const reading = await this.api.request<Reading>(
        "/readings",
        "POST",
        { question: this.question().trim(), kind: "tarot", spread: this.spread().id, allow_reversed: this.reversed() },
        this.key,
      );
      await closing;
      if (this.alive) await this.router.navigate(["/app/mesa", reading.id]);
    } catch (e) {
      await closing;
      await this.scene?.close(false);
      this.error.set(errorText(e));
      this.sealed.set(false);
    } finally {
      this.busy.set(false);
    }
  }
}
