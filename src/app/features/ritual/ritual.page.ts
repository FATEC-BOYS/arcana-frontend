import { Component, computed, DestroyRef, inject, OnInit, signal } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Card, Draw, Reading } from "../../core/api/models";
import { cardFront } from "../../shared/cards/card-art";
import { Host, HOSTS, HostService, Mood } from "../../shared/host/host.service";
import { RitualStageComponent, Shot } from "./ritual-stage.component";
import { RitualStore } from "./ritual.store";
import * as script from "./ritual.script";

interface Choice {
  label: string;
  run: () => void;
}
interface Line {
  who: string;
  text: string;
}
const MAX_LINE = 160;
const TYPE_MS = 22;
const POLL_MS = 2500;
/** Long enough to watch the shuffle even when the API answers at once. */
const SHUFFLE_MS = 2200;
/** Splits long API texts into dialogue-sized lines without cutting sentences. */
function pages(text: string) {
  const out: string[] = [];
  for (const part of text.match(/[^.!?…]+(?:[.!?…]+["”»)]*\s*|$)/g) ?? [text]) {
    const last = out.length - 1;
    if (last >= 0 && (out[last] + part).length <= MAX_LINE) out[last] += part;
    else out.push(part);
  }
  return out.map((p) => p.trim()).filter(Boolean);
}

@Component({
  standalone: true,
  imports: [RouterLink, RitualStageComponent],
  templateUrl: "./ritual.page.html",
  styleUrl: "./ritual.page.css",
})
export class RitualPage implements OnInit {
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  private readonly store = inject(RitualStore);
  private alive = true;
  private round = 0;
  private typing?: ReturnType<typeof setInterval>;
  private poll?: ReturnType<typeof setTimeout>;
  private queue: Line[] = [];
  private after: () => void = () => {};
  private key = "";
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
  readonly asking = signal(false);
  readonly question = signal("");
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
    inject(DestroyRef).onDestroy(() => {
      this.alive = false;
      this.stop();
    });
  }
  ngOnInit() {
    const saved = this.store.pending;
    this.store.pending = null;
    if (saved && this.signedIn()) {
      this.question.set(saved.question);
      this.enter();
      void this.draw(saved.spread);
    }
  }

  choose(host: Host) {
    this.hostService.choose(host);
  }
  begin() {
    this.enter();
    this.clearCards();
    this.mood.set("smile");
    this.frame("talk");
    this.say(script.GREETING, this.themeChoices());
  }
  leave() {
    this.stop();
    this.clearCards();
    this.frame("title");
    this.mode.set("title");
  }
  private enter() {
    this.stop();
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
    this.queue = texts.flatMap(pages).map((text) => ({ who, text }));
    this.pending.set(choices);
    this.after = after;
    this.choices.set([]);
    this.asking.set(false);
    this.waiting.set(false);
    this.next();
  }
  private next() {
    const line = this.queue.shift();
    if (!line) return this.after();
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
    if (!this.queue.length) this.choices.set(this.pending());
  }
  advance() {
    if (!this.canAdvance()) return;
    if (!this.done()) this.finish();
    else this.next();
  }
  skip() {
    if (!this.canAdvance()) return;
    if (this.queue.length) {
      this.log.update((items) => [...items, ...this.queue]);
      this.line.set(this.queue[this.queue.length - 1]);
      this.queue = [];
    }
    this.finish();
  }

  private themeChoices(): Choice[] {
    return [
      ...script.THEMES.map((theme) => ({
        label: theme.label,
        run: () => {
          this.mood.set(theme.mood);
          this.say([theme.reply], [
            ...theme.questions.map((q) => ({ label: q, run: () => this.askSpread(q) })),
            { label: script.OWN_QUESTION, run: () => this.askOwn() },
          ]);
        },
      })),
      { label: script.OWN_QUESTION, run: () => this.askOwn() },
    ];
  }
  private askOwn() {
    this.question.set("");
    this.mood.set("thoughtful");
    this.say([script.ASK_OWN]);
    this.asking.set(true);
  }
  submitQuestion(event: Event) {
    event.preventDefault();
    const text = this.question().trim();
    if (text.length >= 5) this.askSpread(text);
  }
  private askSpread(question: string) {
    this.question.set(question);
    this.key = "";
    this.log.update((items) => [...items, { who: "Você", text: question }]);
    this.mood.set("smile");
    this.say([script.ASK_SPREAD], [
      { label: "Três cartas", run: () => this.commit("three_cards") },
      { label: "Só uma", run: () => this.commit("daily") },
    ]);
  }
  private commit(spread: string) {
    if (this.signedIn()) return void this.draw(spread);
    this.frame("talk");
    const go = (path: string) => () => {
      this.store.pending = { question: this.question(), spread };
      void this.router.navigate([path], { queryParams: { returnUrl: "/ritual" } });
    };
    this.say([script.ASK_NAME], [
      { label: "Já tenho um diário", run: go("/entrar") },
      { label: "Criar meu diário", run: go("/cadastro") },
    ]);
  }

  private async draw(spread: string) {
    const round = this.round;
    const current = () => this.alive && round === this.round && this.mode() === "scene";
    this.clearCards();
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
      this.meanings = new Map(cards.map((c) => [c.id, c.meaning]));
      this.reading.set(reading);
      this.listen(reading.id, round);
      const dealt = await Promise.all(this.draws().map((d) => cardFront(d.card_id, d.name, d.reversed)));
      if (!current()) return;
      this.frame("table");
      this.cards.set(dealt);
      this.say([script.DEALT], [this.revealChoice(0)]);
      this.calling.set(0);
    } catch (e) {
      if (!current()) return;
      this.say([errorText(e)], [
        { label: "Tentar de novo", run: () => void this.draw(spread) },
        { label: "Mudar a pergunta", run: () => this.begin() },
      ]);
    }
  }
  private meanings = new Map<string, string>();
  private draws(): Draw[] {
    return this.reading()?.facts.cards ?? [];
  }
  private revealChoice(index: number): Choice {
    return { label: "Virar: " + this.draws()[index].position, run: () => this.reveal() };
  }
  reveal() {
    const index = this.revealed();
    const card = this.draws()[index];
    // A tap on the card itself only counts while the host is offering it.
    if (!card || !this.choices().length) return;
    this.revealed.set(index + 1);
    this.calling.set(-1);
    this.frame("card", index);
    const meaning = this.meanings.get(card.card_id);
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

  private listen(id: string, round: number) {
    this.poll = setTimeout(async () => {
      try {
        const reading = await this.api.request<Reading>("/readings/" + id);
        if (!this.alive || round !== this.round) return;
        this.reading.set(reading);
        if (["pending", "processing"].includes(reading.status)) return this.listen(id, round);
        if (this.waiting()) this.interpret();
      } catch (e) {
        if (!this.alive || round !== this.round || !this.waiting()) {
          if (this.alive && round === this.round) this.listen(id, round);
          return;
        }
        this.say([errorText(e)], [
          { label: "Tentar de novo", run: () => { this.listen(id, round); this.interpret(); } },
          ...this.endings(),
        ]);
      }
    }, POLL_MS);
  }
  private interpret() {
    const reading = this.reading();
    if (!reading) return;
    this.frame("talk");
    if (reading.status === "pending" || reading.status === "processing") {
      this.mood.set("thoughtful");
      this.say([script.LISTENING]);
      this.waiting.set(true);
    } else if (reading.result) {
      this.mood.set("smile");
      this.say([reading.result.summary, ...reading.result.reflections, script.FAREWELL], this.endings());
    } else {
      this.mood.set("serious");
      this.say([reading.error_code === "llm_not_configured" ? script.NO_READER : script.FAILED], this.endings());
    }
  }
  private endings(): Choice[] {
    const id = this.reading()?.id;
    return [
      ...(id ? [{ label: "Abrir no meu diário", run: () => void this.router.navigate(["/app/mesa", id]) }] : []),
      { label: "Fazer outra pergunta", run: () => this.begin() },
      { label: "Deixar a mesa", run: () => this.leave() },
    ];
  }
}
