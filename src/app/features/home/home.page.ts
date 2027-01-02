import { Component, computed, DestroyRef, effect, inject, signal, untracked } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { ApiError, ArcanaService, errorText } from "../../core/api/arcana.service";
import { Card, Encounter, Encounters, Reading, VisitorCard } from "../../core/api/models";
import { careFor } from "../../shared/care/guard";
import { cardFront } from "../../shared/cards/card-art";
import { numeralOf } from "../../shared/cards/card-ranks";
import { pages } from "../../shared/dialogue/pages";
import { HostService, Mood } from "../../shared/host/host.service";
import { filmFrames, stampGrid } from "../../shared/book/measures";
import { TablePage } from "../../shared/book/table.page";
import type { HomeScene, Side } from "./book/home.scene";
import { layoutFor } from "./book/layout";
import * as script from "./home.script";
import { VisitorCardStore } from "./visitor-card.store";
import { TopBarComponent } from "../../shared/ui/top-bar.component";
import { VeilComponent } from "../../shared/ui/veil.component";

interface Choice {
  label: string;
  run: () => void;
}
/** The card on the table: blank, showing an arcana, or showing the person. */
type Face = { kind: "blank" } | { kind: "arcana"; card: Encounter; image: string } | { kind: "person" };
const BLANK = { kind: "blank" } as const;
const asEncounter = ({ card_id, name }: VisitorCard): Encounter => ({ card_id, name, night: "", words: "" });
const TYPE_MS = 22;
const POLL_MS = 2500;
const WORDS_MAX = 280;
const hour = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

@Component({
  standalone: true,
  imports: [TopBarComponent, VeilComponent, RouterLink],
  templateUrl: "./home.page.html",
  styleUrls: ["../../shared/book/table.page.css", "./home.page.css"],
  host: { "(document:visibilitychange)": "clock.set(seconds())" },
})
export class HomePage extends TablePage<HomeScene> {
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  private readonly store = inject(VisitorCardStore);
  private readonly timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  private typing?: ReturnType<typeof setInterval>;
  private poll?: ReturnType<typeof setTimeout>;
  private queue: string[] = [];
  private pending: Choice[] = [];

  readonly seconds = () => Math.floor(Date.now() / 1000);
  private readonly hosts = inject(HostService);
  readonly host = this.hosts.host;
  readonly other = this.hosts.other;
  /** The other host in the middle of a sentence. */
  readonly otherName = computed(() => this.other().name.replace(/^./, (x) => x.toLowerCase()));
  readonly signedIn = this.api.signedIn;
  readonly places = script.PLACES;
  readonly wordsUse = script.WORDS_USE;
  readonly wordsMax = WORDS_MAX;
  readonly moods: Mood[] = ["smile", "surprised", "thoughtful", "serious"];

  readonly titles = { title: script.TITLE, subtitle: script.SUBTITLE };
  /** On narrow screens the stamps are on the other page. */
  readonly looking = signal<"card" | "stamps">("card");
  readonly hovered = signal(-1);
  readonly grid = computed(() => stampGrid(this.majors().length, this.kind()).stamps);
  readonly frames = computed(() => filmFrames(this.places.length, layoutFor(this.kind()).film));

  readonly majors = signal<Card[]>([]);
  readonly state = signal<Encounters | null>(null);
  readonly visitor = signal<VisitorCard | null>(null);
  readonly clock = signal(this.seconds());
  readonly ready = signal(false);
  readonly busy = signal(false);
  readonly turning = signal(false);
  readonly face = signal<Face>(BLANK);
  readonly place = signal<script.Place | null>(null);

  readonly line = signal("");
  readonly shown = signal(0);
  readonly more = signal(false);
  readonly mood = signal<Mood>("smile");
  readonly choices = signal<Choice[]>([]);
  readonly asking = signal(false);
  readonly waiting = signal(false);
  readonly words = signal("");
  readonly typed = computed(() => this.line().slice(0, this.shown()));

  /** Cards in the order of the nights; a visitor has at most the one of tonight. */
  readonly path = computed<Encounter[]>(() => {
    const state = this.state(), visitor = this.visitor();
    return state ? state.found : visitor ? [asEncounter(visitor)] : [];
  });
  readonly found = computed<ReadonlySet<string>>(() => new Set(this.path().map((x) => x.card_id)));
  readonly complete = computed(() => !!this.state() && this.path().length >= this.state()!.total);
  readonly nextNight = computed(() => this.state()?.next_night_at ?? this.visitor()?.next_night_at ?? 0);
  readonly tonight = computed(() => {
    if (this.nextNight() <= this.clock()) return null;
    return this.state() ? this.state()!.tonight : this.path()[0] ?? null;
  });
  readonly action = computed(() =>
    this.complete() ? "Olhar de novo para a carta" : this.tonight() ? "Rever a carta de hoje" : "Virar a carta da noite",
  );
  readonly firstName = computed(() => this.api.user()?.name.trim().split(/\s+/)[0] ?? "");
  readonly title = computed(() => {
    const face = this.face();
    return face.kind === "arcana" ? face.card.name : face.kind === "person" ? this.firstName() : "";
  });
  readonly subtitle = computed(() => {
    const face = this.face();
    if (face.kind === "person") return "A carta sem nome é você";
    return face.kind === "arcana" ? `Arcano ${numeralOf(face.card.card_id)} encontrou você` : "";
  });

  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => {
      clearInterval(this.typing);
      clearTimeout(this.poll);
    });
    effect(() => {
      this.drawn();
      this.scene?.setCards(this.majors());
    });
    effect(() => {
      this.drawn();
      this.scene?.setPath(this.path(), this.book() === "open" && untracked(this.ready));
    });
    effect(() => {
      this.drawn();
      this.scene?.setTicket(this.action(), this.ready() && !this.busy(), this.face().kind === "blank" && !this.turning());
    });
    effect(() => {
      this.drawn();
      this.scene?.setMood(this.mood());
    });
    effect(() => {
      const place = this.place(), hovered = this.hovered();
      this.scene?.shine(hovered >= 0 ? hovered : place ? this.places.indexOf(place) : -1);
    });
    effect(() => {
      this.drawn();
      const at = this.looking();
      this.scene?.look(at);
    });
    void this.open();
  }
  protected async create(canvas: HTMLCanvasElement) {
    const { HomeScene } = await import("./book/home.scene");
    return new HomeScene(canvas, this.titles.title, this.still);
  }
  protected async build(scene: HomeScene) {
    await scene.build(this.titles.subtitle, this.places, this.host());
    scene.setHostName(this.host().name);
  }
  /** Calls the other host to the diary; the choice is the same one of the ritual. */
  changeHost() {
    this.hosts.choose(this.other());
    void this.scene?.changeHost(this.host());
  }
  raise(on: boolean) {
    this.scene?.raise(on);
  }

  /** Loads the catalogue and the path of the person, and keeps the card turned before signing up. */
  private async open() {
    this.ready.set(false);
    this.say([script.FIRST]);
    try {
      const [cards, claimed] = await Promise.all([
        this.api.request<Card[]>("/cards", "GET", undefined, undefined, false),
        this.signedIn() ? this.follow() : this.remember(),
        this.signedIn() && !this.api.user() ? this.api.profile() : null,
      ]);
      if (!this.alive) return;
      this.majors.set(cards.filter((card) => card.arcana === "major"));
      this.ready.set(true);
      if (claimed) this.say([script.CLAIMED(claimed)], "surprised");
      else this.greet();
    } catch (e) {
      if (this.alive) this.say([errorText(e)], "serious", [{ label: "Tentar de novo", run: () => void this.open() }]);
    }
  }
  private remember(): null {
    const card = this.store.read();
    this.visitor.set(card && card.next_night_at > this.seconds() ? card : null);
    return null;
  }
  /** Name of the visitor's card when the diary has just received it. */
  private async follow(): Promise<string | null> {
    const card = this.store.read();
    if (card) {
      try {
        const state = await this.turn(card.claim);
        this.store.write(null);
        this.state.set(state);
        return state.tonight?.card_id === card.card_id ? card.name : null;
      } catch (e) {
        // 422: the signature expired. 409: nothing left to find. Neither will change by insisting.
        if (!(e instanceof ApiError) || ![409, 422].includes(e.status)) throw e;
        this.store.write(null);
      }
    }
    this.state.set(await this.api.request<Encounters>("/encounters?timezone=" + encodeURIComponent(this.timezone)));
    return null;
  }
  private turn(claim?: string) {
    return this.api.request<Encounters>("/encounters", "POST", { timezone: this.timezone, ...(claim ? { claim } : {}) });
  }
  private greet() {
    if (this.complete()) this.say([script.COMPLETE]);
    else if (this.tonight()) this.say([script.SEEN(hour.format(this.nextNight() * 1000))]);
    else this.say([this.path().length ? script.AGAIN : script.FIRST]);
  }

  /** Queues spoken lines; the choices appear with the last one. */
  private say(texts: string[], mood: Mood = "smile", choices: Choice[] = []) {
    this.queue = texts.flatMap(pages);
    this.pending = choices;
    this.choices.set([]);
    this.asking.set(false);
    this.waiting.set(false);
    this.place.set(null);
    this.mood.set(mood);
    this.next();
  }
  next() {
    clearInterval(this.typing);
    if (this.shown() < this.line().length && this.more()) return this.settle();
    const line = this.queue.shift();
    if (line === undefined) return;
    this.line.set(line);
    this.shown.set(this.still ? line.length : 0);
    this.more.set(this.queue.length > 0);
    if (!this.queue.length) this.choices.set(this.pending);
    if (this.still) return;
    this.typing = setInterval(() => {
      this.shown.update((n) => n + 1);
      if (this.shown() >= line.length) clearInterval(this.typing);
    }, TYPE_MS);
  }
  private settle() {
    this.shown.set(this.line().length);
  }

  way = (place: script.Place) => (this.signedIn() && place.inside) || place.path;
  /** The first touch makes the host talk about the place; the second one goes there. */
  visit(place: script.Place) {
    if (this.place() === place) return void this.router.navigate([this.way(place)], { queryParams: place.query });
    this.say([place.line], place.mood);
    this.place.set(place);
  }

  /** The big button: the card of the night or, when none is missing, the person. */
  async look() {
    if (this.busy() || !this.ready()) return;
    this.clock.set(this.seconds());
    this.busy.set(true);
    try {
      if (this.complete()) return await this.lookAtPerson();
      const known = this.tonight();
      if (known) return await this.reveal(known);
      this.say([script.TURNING], "thoughtful");
      if (this.signedIn()) {
        const state = await this.turn();
        if (this.alive && state.tonight) await this.reveal(state.tonight, () => this.state.set(state));
      } else {
        const card = await this.api.request<VisitorCard>("/encounters/visitor", "POST", { timezone: this.timezone }, undefined, false);
        this.store.write(card);
        if (this.alive) await this.reveal(asEncounter(card), () => this.visitor.set(card));
      }
    } catch (e) {
      if (this.alive) this.say([errorText(e)], "serious");
    } finally {
      this.busy.set(false);
    }
  }
  async review(cardId: string) {
    const card = this.path().find((x) => x.card_id === cardId);
    if (!card || this.busy()) return;
    this.busy.set(true);
    try {
      await this.reveal(card);
    } catch (e) {
      if (this.alive) this.say([errorText(e)], "serious");
    } finally {
      this.busy.set(false);
    }
  }
  /** `arrive` files a card seen for the first time; its stamp must not give it away before it turns. */
  private async reveal(card: Encounter, arrive?: () => void) {
    const first = !!arrive;
    const image = await cardFront(card.card_id, card.name, false);
    if (!this.alive) return;
    await this.lift({ kind: "arcana", image }, first);
    if (!this.alive) return;
    this.face.set({ kind: "arcana", card, image });
    arrive?.();
    const meaning = this.majors().find((x) => x.id === card.card_id)?.meaning;
    const opening = first ? script.REVEALED(card.name) : script.REVIEW(card.name);
    const spoken = [opening, ...(meaning ? [meaning] : [])];
    if (this.signedIn()) {
      this.say([...spoken, script.ASK_WORDS], first ? "surprised" : "smile");
      this.words.set(card.words);
      this.asking.set(true);
    } else
      this.say([...spoken, script.ASK_DIARY], first ? "surprised" : "smile", [
        { label: "Criar meu diário", run: () => this.enter("/cadastro") },
        { label: "Já tenho um diário", run: () => this.enter("/entrar") },
      ]);
  }
  private enter(path: string) {
    void this.router.navigate([path], { queryParams: { returnUrl: "/" } });
  }
  /** Turns the card on the page; the words come after it lands. */
  private async lift(side: Side, celebrate = false) {
    this.looking.set("card");
    this.turning.set(true);
    await this.scene?.show(side, celebrate);
    this.turning.set(false);
  }
  /** Turns the card face down again. */
  close() {
    clearTimeout(this.poll);
    this.blank();
    this.greet();
  }
  private blank() {
    this.face.set(BLANK);
    void this.lift(BLANK);
  }

  async keep(event: Event) {
    event.preventDefault();
    const face = this.face(), state = this.state();
    if (face.kind !== "arcana" || !state || this.busy()) return;
    this.busy.set(true);
    try {
      const saved = await this.api.request<Encounter>("/encounters/" + face.card.card_id, "PUT", { words: this.words().trim() });
      if (!this.alive) return;
      const same = (x: Encounter) => (x.card_id === saved.card_id ? saved : x);
      this.state.set({ ...state, found: state.found.map(same), tonight: state.tonight && same(state.tonight) });
      this.blank();
      if (this.complete()) this.say([script.COMPLETE]);
      else this.say([script.KEPT(state.total - state.found.length)]);
    } catch (e) {
      if (!this.alive) return;
      const words = this.words();
      this.say([errorText(e)], "serious");
      this.words.set(words);
      this.asking.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  /** After every arcana, the nameless card shows who was turning the cards. */
  private async lookAtPerson() {
    const known = this.state()?.portrait_id;
    const reading = await (known
      ? this.api.request<Reading>("/readings/" + known)
      : this.api.request<Reading>("/encounters/portrait", "POST"));
    if (!this.alive) return;
    this.state.update((state) => state && { ...state, portrait_id: reading.id });
    await this.lift({ kind: "person", name: this.firstName() }, true);
    if (!this.alive) return;
    this.face.set({ kind: "person" });
    this.tell(reading, [script.PORTRAIT(this.firstName())]);
  }
  private tell(reading: Reading, before: string[] = []) {
    const back: Choice = { label: "Voltar ao diário", run: () => this.close() };
    const diary: Choice = { label: "Abrir no meu diário", run: () => void this.router.navigate(["/app/mesa", reading.id]) };
    const care = careFor(reading.error_code);
    if (care) {
      // The server lets the person rewrite their words and ask for the portrait again.
      this.state.update((state) => state && { ...state, portrait_id: null });
      this.blank();
      this.say([...care.lines, script.REWRITE], care.mood, care.contacts.map(({ label, href }) => ({ label, run: () => void window.open(href, "_blank", "noopener") })));
    } else if (reading.status === "pending" || reading.status === "processing") {
      if (before.length) this.say([...before, script.WRITING], "surprised");
      this.waiting.set(true);
      this.poll = setTimeout(() => void this.refresh(reading.id), POLL_MS);
    } else if (reading.result)
      this.say([...before, reading.result.summary, ...reading.result.reflections, script.FAREWELL], "smile", [diary, back]);
    else {
      const silent = ["llm_not_configured", "ai_release_not_approved"].includes(reading.error_code ?? "");
      this.say([...before, silent ? script.PORTRAIT_NO_READER : script.PORTRAIT_FAILED], "thoughtful", [diary, back]);
    }
  }
  private async refresh(id: string) {
    // The answer waits for whoever is still reading the lines before it.
    if (this.more()) {
      this.poll = setTimeout(() => void this.refresh(id), POLL_MS);
      return;
    }
    try {
      const reading = await this.api.request<Reading>("/readings/" + id);
      if (this.alive && this.face().kind === "person") this.tell(reading);
    } catch (e) {
      if (!this.alive || this.face().kind !== "person") return;
      this.say([errorText(e)], "serious", [
        { label: "Tentar de novo", run: () => void this.refresh(id) },
        { label: "Voltar ao diário", run: () => this.close() },
      ]);
    }
  }
}
