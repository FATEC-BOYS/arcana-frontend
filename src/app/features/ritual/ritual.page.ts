import { Component, computed, DestroyRef, effect, ElementRef, inject, OnInit, signal, viewChild } from "@angular/core";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { ApiError, ArcanaService, errorText } from "../../core/api/arcana.service";
import { Card, Chart, ChartItem, Draw, Reading, VisitorCard } from "../../core/api/models";
import { cardFront } from "../../shared/cards/card-art";
import { numeralOf } from "../../shared/cards/card-ranks";
import { Host, HOSTS, HostService, Mood } from "../../shared/host/host.service";
import { Care, careFor, UNSURE } from "../../shared/care/guard";
import { pages } from "../../shared/dialogue/pages";
import { clockTrouble } from "../../shared/sky/birth";
import { Place, PlacesService } from "../../shared/sky/places.service";
import { SkyWatchComponent } from "../../shared/sky/sky-watch.component";
import { signName } from "../../shared/sky/zodiac";
import { UsageService } from "../../core/usage/usage.service";
import { VisitorCardStore } from "../home/visitor-card.store";
import { Scene, RitualStageComponent, Shot } from "./ritual-stage.component";
import { RitualStore } from "./ritual.store";
import * as script from "./ritual.script";
import * as sky from "./observatory.script";
import { TopBarComponent } from "../../shared/ui/top-bar.component";
import { QUESTION_MAX, TextCountComponent } from "../../shared/ui/text-count.component";

interface Choice {
  label: string;
  run: () => void;
}
/** What the visitor is typing or picking right now. */
type Asking = "question" | "date" | "time" | "place";
interface Birth {
  date: string;
  time: string | null;
  place?: Place;
  fold: 0 | 1 | null;
}
interface Line {
  who: string;
  text: string;
}
/** Choices may pile up on a phone: the watch never gives away more than this part of the screen. */
const FOOT_MAX = 0.6;
const TYPE_MS = 22;
const POLL_MS = 2500;
/** Long enough to watch the shuffle even when the API answers at once. */
const SHUFFLE_MS = 2200;
const degree = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const brDate = (iso: string) => iso.split("-").reverse().join("/");
const localToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

@Component({
  standalone: true,
  imports: [TopBarComponent, TextCountComponent, RouterLink, RitualStageComponent, SkyWatchComponent],
  templateUrl: "./ritual.page.html",
  styleUrl: "./ritual.page.css",
})
export class RitualPage implements OnInit {
  readonly questionMax = QUESTION_MAX;
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  private readonly store = inject(RitualStore);
  private readonly route = inject(ActivatedRoute);
  private readonly places = inject(PlacesService);
  private alive = true;
  private round = 0;
  private typing?: ReturnType<typeof setInterval>;
  private poll?: ReturnType<typeof setTimeout>;
  private readonly visitorCard = inject(VisitorCardStore);
  private readonly usage = inject(UsageService);
  /** What the host still has to say after this line. */
  readonly queue = signal<Line[]>([]);
  private after: () => void = () => {};
  private key = "";
  private theme: script.Theme | null = null;
  private turn: () => void = () => {};
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  private readonly hostService = inject(HostService);
  readonly host = this.hostService.host;
  readonly hosts = HOSTS;
  readonly signedIn = this.api.signedIn;
  readonly mode = signal<"title" | "scene">("title");
  readonly line = signal<Line | null>(null);
  readonly shown = signal(0);
  readonly choices = signal<Choice[]>([]);
  readonly pending = signal<Choice[]>([]);
  readonly asking = signal<Asking | null>(null);
  /** The way to the previous choice, without starting over. */
  readonly back = signal<Choice | null>(null);
  /** What the skip button does now: it never goes beyond what the host is saying. */
  readonly skipLabel = computed(() =>
    !this.queue().length ? "" : this.pending().length ? "Pular para a escolha" : "Pular para o fim da fala",
  );
  readonly answer = signal("");
  readonly question = signal("");
  readonly scene = signal<Scene>("salon");
  readonly chart = signal<Chart | null>(null);
  readonly lit = signal("");
  /** The watch comes to the table while the sky is being found and stays while it is being read. */
  readonly turning = signal(false);
  readonly watching = computed(() => this.scene() === "observatory" && this.mode() === "scene" && (this.turning() || !!this.chart()));
  /** What the dialogue covers of the screen, so the watch fits above it. */
  readonly foot = signal(0);
  readonly head = signal(0);
  private readonly bar = viewChild<ElementRef<HTMLElement>>("bar");
  private readonly play = viewChild<ElementRef<HTMLElement>>("play");
  readonly noPlace = signal(false);
  readonly climbLabel = sky.CLIMB;
  readonly today = localToday();
  private birth: Birth = { date: "", time: null, fold: null };
  readonly log = signal<Line[]>([]);
  readonly logOpen = signal(false);
  readonly waiting = signal(false);
  readonly reading = signal<Reading | null>(null);
  readonly revealed = signal(0);
  readonly typed = computed(() => this.line()?.text.slice(0, this.shown()) ?? "");
  readonly mood = signal<Mood>("smile");
  readonly shot = signal<Shot>("title");
  readonly focus = signal(0);
  readonly cards = signal<string[]>([]);
  readonly calling = signal(-1);
  readonly done = computed(() => this.shown() >= (this.line()?.text.length ?? 0));
  readonly canAdvance = computed(() => !this.waiting() && !this.asking() && !this.choices().length);

  constructor() {
    const box = new ResizeObserver(() => {
      const play = this.play()?.nativeElement, bar = this.bar()?.nativeElement;
      if (play) this.foot.set(Math.min(play.offsetHeight, innerHeight * FOOT_MAX));
      // On a narrow screen the medals would pass under the buttons of the top.
      if (bar) this.head.set(innerWidth < innerHeight ? bar.offsetTop + bar.offsetHeight : 0);
    });
    effect(() => {
      box.disconnect();
      for (const part of [this.play(), this.bar()]) if (part) box.observe(part.nativeElement);
    });
    inject(DestroyRef).onDestroy(() => box.disconnect());
    inject(DestroyRef).onDestroy(() => {
      this.alive = false;
      this.stop();
    });
  }
  ngOnInit() {
    if (this.route.snapshot.queryParamMap.get("cena") === sky.SCENE) return this.climb();
    const pending = this.signedIn() && this.store.take();
    if (pending) void this.resume(pending.question, pending.card);
  }

  choose(host: Host) {
    this.hostService.choose(host);
  }
  begin() {
    this.enter();
    this.scene.set("salon");
    this.askTheme(script.GREETING);
  }
  leave() {
    // Who has a diary did not come through the reception.
    if (this.signedIn()) return void this.router.navigate(["/app/diario"]);
    this.stop();
    this.clearCards();
    this.frame("title");
    this.scene.set("salon");
    this.chart.set(null);
    this.mode.set("title");
  }
  private enter() {
    this.stop();
    this.turning.set(false);
    this.round++;
    this.key = "";
    this.reading.set(null);
    this.revealed.set(0);
    this.log.set([]);
    this.mode.set("scene");
  }
  private frame(shot: Shot, focus = 0) {
    this.focus.set(focus);
    this.shot.set(shot);
  }
  private clearCards() {
    this.cards.set([]);
    this.calling.set(-1);
  }
  private stop() {
    clearInterval(this.typing);
    clearTimeout(this.poll);
  }

  /** Queues spoken lines; choices appear with the last one, otherwise `after` runs on the next tap. */
  private say(texts: string[], choices: Choice[] = [], after: () => void = () => {}, who = this.host().name) {
    this.queue.set(texts.flatMap(pages).map((text) => ({ who, text })));
    this.back.set(null);
    this.pending.set(choices);
    this.after = after;
    this.choices.set([]);
    this.asking.set(null);
    this.waiting.set(false);
    this.next();
  }
  private next() {
    const [line, ...rest] = this.queue();
    if (!line) return this.after();
    this.queue.set(rest);
    clearInterval(this.typing);
    this.line.set(line);
    this.log.update((items) => [...items, line]);
    this.shown.set(this.still ? line.text.length : 0);
    if (this.still) return this.finish();
    this.typing = setInterval(() => {
      this.shown.update((n) => n + 1);
      if (this.done()) this.finish();
    }, TYPE_MS);
  }
  private finish() {
    clearInterval(this.typing);
    this.shown.set(this.line()?.text.length ?? 0);
    if (!this.queue().length) this.choices.set(this.pending());
  }
  /** One touch is always enough: in the middle of a line it completes the line and goes on. */
  advance() {
    if (!this.done()) this.finish();
    if (this.canAdvance()) this.next();
  }
  skip() {
    const left = this.queue();
    if (!this.canAdvance() || !left.length) return;
    this.log.update((items) => [...items, ...left]);
    this.line.set(left[left.length - 1]);
    this.queue.set([]);
    this.finish();
  }

  private askTheme(lines = script.GREETING.slice(-1)) {
    this.clearCards();
    this.mood.set("smile");
    this.frame("talk");
    this.say(lines, [
      ...script.THEMES.map((theme) => ({ label: theme.label, run: () => this.askQuestion(theme) })),
      { label: script.OWN_QUESTION, run: () => this.askOwn(script.TO_THEMES, () => this.askTheme()) },
    ]);
    this.theme = null;
  }
  private askQuestion(theme: script.Theme) {
    this.theme = theme;
    this.clearCards();
    this.mood.set(theme.mood);
    this.frame("talk");
    this.say([theme.reply], [
      ...theme.questions.map((q) => ({ label: q, run: () => void this.oneCard(q) })),
      { label: script.OWN_QUESTION, run: () => this.askOwn(script.TO_QUESTIONS, () => this.askQuestion(theme)) },
    ]);
    this.back.set({ label: script.TO_THEMES, run: () => this.askTheme() });
  }
  private askOwn(label: string, run: () => void) {
    this.mood.set("thoughtful");
    this.say([script.ASK_OWN]);
    this.ask("question");
    this.back.set({ label, run });
  }
  /** Opens a field in the dialogue box; call it right after the line that asks for it. */
  private ask(kind: Asking) {
    this.answer.set("");
    this.noPlace.set(false);
    this.asking.set(kind);
  }
  submitAnswer(event: Event) {
    event.preventDefault();
    const text = this.answer().trim();
    const kind = this.asking();
    if (kind === "question" && text.length >= 5) {
      if (this.scene() === "observatory") void this.readSky(text);
      else void this.oneCard(text, true);
    } else if (kind === "date" && text) this.setDate(text);
    else if (kind === "time" && text) this.setTime(text);
    else if (kind === "place") void this.findPlace(text);
  }
  private spoken(text: string) {
    this.log.update((items) => [...items, { who: "Você", text }]);
  }
  /** Some questions need a person, not a card. */
  private async cared(question: string): Promise<Care | undefined> {
    const answer = await this.api
      .request<{ code: string | null }>("/care", "POST", { question }, undefined, false)
      .catch(() => null);
    return answer ? careFor(answer.code) : UNSURE;
  }
  /** Who has no account turns a real card before anything is asked of them. `own` is a question in their words. */
  private async oneCard(question: string, own = false) {
    const current = this.watch();
    this.question.set(question);
    this.spoken(question);
    this.clearCards();
    this.mood.set("thoughtful");
    this.frame("talk");
    const seen = this.visitorCard.tonight();
    this.say([script.SHUFFLING]);
    this.waiting.set(true);
    const shuffled = new Promise((done) => setTimeout(done, this.still || seen ? 0 : SHUFFLE_MS));
    try {
      // First of all, so that the card of the night is not spent on it.
      const care = own ? await this.cared(question) : undefined;
      if (!current()) return;
      if (care && care !== UNSURE) return this.comfort(care, () => this.askTheme());
      if (care) {
        await new Promise<void>((goOn) => this.comfort(care, () => this.askTheme(), { label: script.GO_ON, run: goOn }));
        if (!current()) return;
        this.mood.set("thoughtful");
        this.say([script.SHUFFLING]);
        this.waiting.set(true);
      }
      const [card, cards] = await Promise.all([
        seen ?? this.visitorCard.draw(),
        this.api.request<Card[]>("/cards", "GET", undefined, undefined, false),
        shuffled,
      ]);
      const front = await cardFront(card.card_id, card.name, false);
      if (!current()) return;
      this.frame("table");
      this.cards.set([front]);
      const about = cards.find((c) => c.id === card.card_id);
      if (seen) return this.tellCard(card, about, script.SEEN);
      this.turn = () => this.tellCard(card, about, script.TURNED);
      this.say([script.ONE_CARD], [{ label: script.TURN, run: () => this.reveal() }]);
      this.calling.set(0);
    } catch (e) {
      if (!current()) return;
      this.say([errorText(e)], [{ label: "Tentar de novo", run: () => void this.oneCard(question, own) }]);
    }
    this.offerOther();
  }
  /** Name, number and a short reading, and only then the invitation. */
  private tellCard(card: VisitorCard, about: Card | undefined, opening: (name: string, number: string) => string) {
    this.revealed.set(1);
    this.calling.set(-1);
    this.mood.set("surprised");
    this.frame("card");
    this.say(
      [opening(card.name, numeralOf(card.card_id)), ...(about ? [about[this.theme?.reads ?? "meaning"], script.ASKS(about.question)] : [])],
      [],
      () => this.invite(card),
    );
    this.offerOther();
  }
  private invite(card: VisitorCard) {
    this.mood.set("smile");
    this.frame("table");
    const go = (path: string) => () => {
      this.store.pending = { question: this.question(), card };
      void this.router.navigate([path], { queryParams: { returnUrl: "/ritual" } });
    };
    this.say(script.KEEP, [
      { label: "Criar meu diário", run: go("/cadastro") },
      { label: "Já tenho um diário", run: go("/entrar") },
      { label: "Agora não", run: () => this.leave() },
    ]);
    this.offerOther();
  }
  /** Another question for the same card of the night. */
  private offerOther() {
    const theme = this.theme;
    this.back.set({ label: script.TO_OTHER, run: () => (theme ? this.askQuestion(theme) : this.askTheme()) });
  }
  /** Back from signing in: the same card and the same question, and now the whole spread. */
  private async resume(question: string, card: VisitorCard) {
    this.enter();
    this.scene.set("salon");
    const current = this.watch();
    this.question.set(question);
    this.mood.set("smile");
    this.frame("table");
    this.say([script.SHUFFLING]);
    this.waiting.set(true);
    try {
      const [state, front] = await Promise.all([this.visitorCard.deliver(card), cardFront(card.card_id, card.name, false), this.usage.refresh()]);
      if (!current()) return;
      this.cards.set([front]);
      this.revealed.set(1);
      if (this.usage.spent()) return this.rest();
      const kept = state?.found.some((x) => x.card_id === card.card_id);
      this.say([(kept ? script.KEPT : script.STILL_HERE)(card.name), ...this.lastOne(), script.MORE_CARDS], [
        { label: "Três cartas", run: () => void this.draw("three_cards") },
        { label: "Só uma", run: () => void this.draw("daily") },
      ]);
    } catch (e) {
      if (current()) this.say([errorText(e)], [{ label: "Tentar de novo", run: () => void this.resume(question, card) }]);
    }
  }
  /** The host says it before the person asks, and not after. */
  private lastOne() {
    return this.usage.last() ? [script.LAST_ONE(this.usage.renews())] : [];
  }
  private rest() {
    this.mood.set("smile");
    this.say([script.SPENT(this.usage.renews())], [
      { label: "Abrir meu diário", run: () => void this.router.navigate(["/app/diario"]) },
      { label: this.chart() ? sky.LEAVE : "Deixar a mesa", run: () => this.leave() },
    ]);
  }
  /** Who has a diary asks the next question on its own table. */
  private another() {
    if (this.signedIn()) void this.router.navigate(["/app/leitura"]);
    else this.begin();
  }

  private async draw(spread: string) {
    const round = this.round;
    const current = () => this.alive && round === this.round && this.mode() === "scene";
    this.clearCards();
    this.revealed.set(0);
    this.mood.set("thoughtful");
    this.frame("talk");
    this.say([script.SHUFFLING]);
    this.waiting.set(true);
    // The same key is kept on retry so a lost response never creates a second reading.
    this.key ||= crypto.randomUUID();
    try {
      const [reading, cards] = await Promise.all([
        this.api.request<Reading>(
          "/readings",
          "POST",
          { question: this.question().trim(), kind: "tarot", spread, allow_reversed: true },
          this.key,
        ),
        this.api.request<Card[]>("/cards", "GET", undefined, undefined, false),
        new Promise((done) => setTimeout(done, this.still ? 0 : SHUFFLE_MS)),
      ]);
      if (!current()) return;
      this.meanings = new Map(cards.map((c) => [c.id, c]));
      this.reading.set(reading);
      this.listen(reading.id, round);
      const dealt = await Promise.all(this.draws().map((d) => cardFront(d.card_id, d.name, d.reversed)));
      if (!current()) return;
      // The poll may have found a care response while the card art was rendering;
      // never overwrite that with the invitation to reveal a card.
      if (careFor(this.reading()?.error_code)) return this.interpret();
      this.frame("table");
      this.cards.set(dealt);
      this.say([script.DEALT], [this.revealChoice(0)]);
      this.calling.set(0);
    } catch (e) {
      if (!current()) return;
      if (e instanceof ApiError && e.status === 429) {
        await this.usage.refresh();
        if (!current()) return;
        if (this.usage.spent()) return this.rest();
      }
      this.say([errorText(e)], [
        { label: "Tentar de novo", run: () => void this.draw(spread) },
        { label: "Mudar a pergunta", run: () => this.another() },
      ]);
    }
  }

  /** The observatory: birth data by conversation, then the real chart and a question about it. */
  climb() {
    this.enter();
    this.scene.set("observatory");
    this.clearCards();
    this.chart.set(null);
    this.lit.set("");
    this.mood.set("smile");
    this.frame("talk");
    if (!this.signedIn()) {
      const go = (path: string) => () =>
        void this.router.navigate([path], { queryParams: { returnUrl: `/ritual?cena=${sky.SCENE}` } });
      // The invitation is a line of its own, so skipping the greeting never lands on it.
      return this.say(sky.GREETING, [], () =>
        this.say([sky.SIGN_IN], [
          { label: "Já tenho um diário", run: go("/entrar") },
          { label: "Criar meu diário", run: go("/cadastro") },
        ]),
      );
    }
    this.say(sky.GREETING, [], () => void this.welcome());
  }
  private async welcome() {
    const current = this.watch();
    this.waiting.set(true);
    try {
      const [last] = await this.api.request<ChartItem[]>("/astrology/charts?limit=1&offset=0");
      if (!current()) return;
      this.say([sky.INVITE], [
        ...(last ? [{ label: sky.REVISIT(brDate(last.birth_input.birth_date)), run: () => void this.revisit(last.id) }] : []),
        { label: last ? sky.NEW_SKY : sky.START, run: () => this.askDate() },
      ]);
    } catch (e) {
      if (current()) this.say([errorText(e)], [{ label: "Tentar de novo", run: () => void this.welcome() }]);
    }
  }
  private watch() {
    const round = this.round;
    return () => this.alive && round === this.round && this.mode() === "scene";
  }
  private askDate() {
    this.birth = { date: "", time: null, fold: null };
    this.mood.set("smile");
    this.say([sky.ASK_DATE]);
    this.ask("date");
  }
  private setDate(date: string) {
    if (date > this.today) return;
    this.birth.date = date;
    this.spoken(brDate(date));
    this.askTime(sky.ASK_TIME);
  }
  private askTime(line: string) {
    this.mood.set("thoughtful");
    this.birth.fold = null;
    this.say([line], [{ label: sky.NO_TIME, run: () => this.setTime(null) }]);
    this.ask("time");
  }
  private setTime(time: string | null) {
    this.birth.time = time;
    this.spoken(time ?? sky.NO_TIME);
    // The place is already known when only the time had to be corrected.
    if (this.birth.place) return void this.calculate();
    this.mood.set("smile");
    this.say([sky.ASK_PLACE]);
    this.ask("place");
    this.places.load().catch(() => {}); // Warms up the list; the search itself reports a failure.
  }
  type(text: string) {
    this.answer.set(text);
    if (this.asking() === "place") void this.findPlace(text);
  }
  private async findPlace(text: string) {
    const current = () => this.alive && this.asking() === "place" && this.answer().trim() === text.trim();
    try {
      const found = await this.places.search(text);
      if (!current()) return;
      this.finish();
      this.noPlace.set(text.trim().length > 2 && !found.length);
      this.choices.set(found.map((place) => ({ label: place.label, run: () => this.setPlace(place) })));
    } catch (e) {
      if (!current()) return;
      this.say([errorText(e)], [{ label: "Tentar de novo", run: () => this.setTime(this.birth.time) }]);
    }
  }
  readonly noPlaceText = sky.NO_PLACE;
  private setPlace(place: Place) {
    this.birth.place = place;
    this.spoken(place.label);
    void this.calculate();
  }
  private calculate() {
    const { date, time, place, fold } = this.birth;
    if (!place) return;
    return this.openSky(
      () =>
        this.api.request<Chart>("/astrology/charts", "POST", {
          birth_date: date,
          birth_time: time,
          latitude: place.latitude,
          longitude: place.longitude,
          timezone: place.timezone,
          fold,
        }),
      (e) => {
        // Daylight saving: the API explains when a local time happened twice or never.
        const trouble = clockTrouble(e);
        const choose = (value: 0 | 1) => () => {
          this.birth.fold = value;
          void this.calculate();
        };
        if (trouble === "twice")
          this.say([sky.TWICE], [
            { label: sky.FIRST_TIME, run: choose(0) },
            { label: sky.SECOND_TIME, run: choose(1) },
          ]);
        else if (trouble === "skipped") this.askTime(sky.SKIPPED);
        else
          this.say([errorText(e)], [
            { label: "Tentar de novo", run: () => void this.calculate() },
            { label: "Mudar os dados", run: () => this.askDate() },
          ]);
      },
    );
  }
  private revisit(id: string) {
    return this.openSky(
      () => this.api.request<Chart>("/astrology/charts/" + id),
      (e) =>
        this.say([errorText(e)], [
          { label: "Tentar de novo", run: () => void this.revisit(id) },
          { label: sky.NEW_SKY, run: () => this.askDate() },
        ]),
    );
  }
  private async openSky(load: () => Promise<Chart>, failed: (e: unknown) => void) {
    const current = this.watch();
    this.mood.set("thoughtful");
    this.say([sky.TURNING]);
    this.waiting.set(true);
    this.chart.set(null);
    this.turning.set(true);
    try {
      const [chart] = await Promise.all([
        load(),
        new Promise((done) => setTimeout(done, this.still ? 0 : SHUFFLE_MS)),
      ]);
      if (!current()) return;
      this.chart.set(chart);
      this.showSky();
    } catch (e) {
      if (current()) failed(e);
    } finally {
      if (current()) this.turning.set(false);
    }
  }
  private showSky() {
    const chart = this.chart();
    if (!chart) return;
    const { sun, moon } = chart.data.planets;
    const { ascendant } = chart.data;
    const point = (planet: { sign: string; position: number }, line: (sign: string, at: string) => string) =>
      line(signName(planet.sign), degree.format(planet.position));
    const steps: { lit: string; text: string }[] = [
      { lit: "", text: sky.FOUND },
      ...(sun ? [{ lit: "sun", text: point(sun, sky.SUN) }] : []),
      ...(moon ? [{ lit: "moon", text: point(moon, sky.MOON) }] : []),
      { lit: "", text: chart.data.birth_time_known && ascendant ? sky.RISING(signName(ascendant.sign)) : sky.NO_RISING },
    ];
    const tell = (i: number) => {
      if (i === steps.length) return this.askSky();
      this.lit.set(steps[i].lit);
      this.say([steps[i].text], [], () => tell(i + 1));
    };
    this.mood.set("surprised");
    this.frame("sky");
    tell(0);
  }
  private askSky() {
    this.lit.set("");
    this.key = "";
    this.mood.set("smile");
    this.frame("sky");
    if (this.usage.spent()) return this.rest();
    this.say([...this.lastOne(), sky.ASK_QUESTION], [
      ...sky.QUESTIONS.map((q) => ({ label: q, run: () => void this.readSky(q) })),
      { label: script.OWN_QUESTION, run: () => this.askOwn(script.TO_QUESTIONS, () => this.askSky()) },
    ]);
  }
  private async readSky(question: string) {
    const chart = this.chart();
    if (!chart) return;
    const current = this.watch();
    if (this.question() !== question || !this.key) this.spoken(question);
    this.question.set(question);
    this.key ||= crypto.randomUUID();
    this.mood.set("thoughtful");
    this.say([sky.LISTENING]);
    this.waiting.set(true);
    try {
      const reading = await this.api.request<Reading>(
        "/readings",
        "POST",
        { kind: "astrology", chart_id: chart.id, question },
        this.key,
      );
      if (!current()) return;
      this.reading.set(reading);
      this.listen(reading.id, this.round);
    } catch (e) {
      if (!current()) return;
      if (e instanceof ApiError && e.status === 429) {
        await this.usage.refresh();
        if (!current()) return;
        if (this.usage.spent()) return this.rest();
      }
      this.say([errorText(e)], [
        { label: "Tentar de novo", run: () => void this.readSky(question) },
        { label: "Mudar a pergunta", run: () => this.askSky() },
      ]);
    }
  }

  private meanings = new Map<string, Card>();
  private draws(): Draw[] {
    return this.reading()?.facts.cards ?? [];
  }
  private revealChoice(index: number): Choice {
    this.turn = () => this.revealNext();
    return { label: "Virar: " + this.draws()[index].position, run: () => this.reveal() };
  }
  /** A tap on the card itself only counts while the host is offering it. */
  reveal() {
    if (this.calling() >= 0 && this.choices().length) this.turn();
  }
  private revealNext() {
    const index = this.revealed();
    const card = this.draws()[index];
    if (!card) return;
    this.revealed.set(index + 1);
    this.calling.set(-1);
    this.frame("card", index);
    const meaning = this.meanings.get(card.card_id)?.[card.reversed ? "reversed" : "meaning"];
    this.say(
      [`${card.position}: ${card.name}${card.reversed ? ", invertida" : ""}.`, ...(meaning ? [meaning] : [])],
      [],
      () => {
        this.frame("table");
        if (index + 1 < this.draws().length) {
          this.say([script.NEXT_CARD], [this.revealChoice(index + 1)]);
          this.calling.set(index + 1);
        } else this.interpret();
      },
    );
  }

  private listen(id: string, round: number, delay = 800) {
    this.poll = setTimeout(async () => {
      try {
        const reading = await this.api.request<Reading>("/readings/" + id);
        if (!this.alive || round !== this.round) return;
        this.reading.set(reading);
        if (["pending", "processing"].includes(reading.status)) return this.listen(id, round, POLL_MS);
        // Someone who needs care, or a question that will not be read, does not wait for the cards.
        if (this.waiting() || careFor(reading.error_code)) this.interpret();
      } catch (e) {
        if (!this.alive || round !== this.round || !this.waiting()) {
          if (this.alive && round === this.round) this.listen(id, round, POLL_MS);
          return;
        }
        this.say([errorText(e)], [
          { label: "Tentar de novo", run: () => { this.listen(id, round); this.interpret(); } },
          ...this.endings(),
        ]);
      }
    }, delay);
  }
  private comfort(care: Care, again: () => void, onward?: Choice) {
    this.calling.set(-1);
    this.mood.set(care.mood);
    this.say(care.lines, [
      ...this.contacts(care),
      ...(onward ? [onward] : []),
      { label: "Fazer outra pergunta", run: again },
      { label: this.chart() ? sky.LEAVE : "Deixar a mesa", run: () => this.leave() },
    ]);
  }
  private contacts(care: Care): Choice[] {
    return care.contacts.map(({ label, href }) => ({ label, run: () => void window.open(href, "_blank", "noopener") }));
  }
  private interpret() {
    const reading = this.reading();
    if (!reading) return;
    const lines = this.scene() === "observatory" ? sky : script;
    this.frame(this.chart() ? "sky" : "talk");
    const care = careFor(reading.error_code);
    if (care) {
      this.comfort(care, () => (this.chart() ? this.askSky() : this.another()));
    } else if (reading.status === "pending" || reading.status === "processing") {
      this.mood.set("thoughtful");
      this.say([lines.LISTENING]);
      this.waiting.set(true);
    } else if (reading.result) {
      this.mood.set("smile");
      this.say([reading.result.summary, ...reading.result.reflections, lines.FAREWELL], this.endings());
    } else {
      this.mood.set("serious");
      this.say([["llm_not_configured", "ai_release_not_approved"].includes(reading.error_code ?? "") ? lines.NO_READER : lines.FAILED, UNSURE.lines[1]], [...this.contacts(UNSURE), ...this.endings()]);
    }
  }
  private endings(): Choice[] {
    const id = this.reading()?.id;
    return [
      ...(id ? [{ label: "Abrir no meu diário", run: () => void this.router.navigate(["/app/mesa", id]) }] : []),
      ...(this.chart()
        ? [
            { label: "Fazer outra pergunta", run: () => this.askSky() },
            { label: sky.LEAVE, run: () => this.leave() },
          ]
        : [
            { label: "Fazer outra pergunta", run: () => this.another() },
            { label: "Deixar a mesa", run: () => this.leave() },
          ]),
    ];
  }
}
