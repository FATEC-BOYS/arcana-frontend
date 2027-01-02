import { Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace } from "three";
import * as papers from "../../../shared/book/papers";
import { CARD, cardPacket, CLOTH, loose, stack } from "../../../shared/book/stack";
import { ease, mix, TableScene } from "../../../shared/book/table.scene";
import { layoutFor } from "./layout";

type Image = Promise<string>;
/** How the deck is after a movement: cards still closed, cards turned, and the faces of the last two. */
export interface Piles { deck: number; open: number; top?: Image; under?: Image }
export type PileName = "deck" | "open";
/** `ready` ends when its face is painted: a card never moves blank. */
interface Card { group: Group; front: Mesh<PlaneGeometry, MeshStandardMaterial>; ready: Promise<void> }

/** Cards that are seen while the deck is mixed, and how many times it is cut. */
const PACKET = 30, ROUNDS = 2;
/** A real deck: cards are taken from one pile, turned and left on the other. */
export class DeckScene extends TableScene {
  private total = 0;
  private state: Piles = { deck: 0, open: 0 };
  private bodies!: Record<PileName, InstancedMesh>;
  private tops!: Record<PileName, Object3D>;
  private lid!: Card;
  /** The last turned cards, from the lowest to the one on top. */
  private shown: Card[] = [];
  private held?: { card: Card; pile: PileName };
  private chain: Promise<void> = Promise.resolve();
  private waiting = 0;
  /** Papers were laid again: movements asked before it no longer apply. */
  private round = 0;

  private get layout() {
    return layoutFor(this.kind);
  }
  protected viewOf() {
    return this.layout.view;
  }
  protected blankPage() {
    return papers.blankPage(this.paper);
  }
  async build() {
    await this.prepare(false);
    this.begin();
  }

  protected arrange() {
    const l = this.layout, wide = this.kind === "wide", { paper, pile } = this;
    this.round++;
    this.held = undefined;
    for (const [at, tint] of [[l.search, "#8c1d31"], [l.page, "#25335c"]] as const) {
      pile.add(this.put(this.sheet(papers.card(paper, at.w, at.h, tint, "#e9bd72"), at.w, at.h, 0.03), { ...at, x: at.x + 0.07, y: at.y - 0.08, z: at.z - 0.05, turn: at.turn - 0.012 }));
      pile.add(this.put(this.sheet(papers.letter(paper, at), at.w, at.h, 0.05), at));
    }
    this.holder("search", l.search, pile);
    this.holder("page", l.page, pile, 0.06);
    this.holder("ticket", l.ticket, pile);
    this.holder("back", l.back, pile);
    l.tabs.forEach((at, i) => this.holder(`tab-${i}`, at, pile, 0.14));
    l.suits.forEach((at, i) => this.holder(`suit-${i}`, at, pile, 0.14));
    this.layTabs(l.tabs, pile);
    this.layTabs(l.suits, pile, "suits", true);
    pile.add(this.addTicket(l.ticket), this.put(this.sheet(papers.label(paper, "Voltar uma carta", l.back), l.back.w, l.back.h, 0.02), l.back));

    this.bodies = { deck: stack(l.deck, this.total, 0.96), open: stack(l.open, this.total, 0.91) };
    pile.add(this.bodies.deck, this.bodies.open);
    this.tops = { deck: this.holder("deck", l.deck, pile), open: this.holder("open", l.open, pile) };
    this.lid = this.card();
    this.lid.group.rotation.y = Math.PI;
    this.shown = [];
    for (const image of [this.state.under, this.state.top]) if (image) this.shown.push(this.card(image));
    this.settle();

    this.scatter(
      wide ? [[3.2, 4.2, "#25335c", "#c9a25e", 6.2, -2.6, -0.5, 0.2], [3.4, 3, "#8c1d31", "#e9bd72", -6.9, 3.2, -0.5, 0.25]] : [[3.4, 3, "#25335c", "#c9a25e", -2, 4.9, -0.5, 0.2]],
      [],
      wide ? [["rose", 1.7, 6.5, -3.1, 0.3, -0.3], ["butterfly-side", 1.05, -6.75, 3.1, 0.3, 0.25]] : [["butterfly", 0.8, 2.35, 4.62, 0.3, -0.3]],
    );
  }

  private card(image?: Image): Card {
    const card: Card = { ...this.playingCard(), ready: Promise.resolve() };
    card.front.visible = false;
    card.group.scale.setScalar(this.layout.deck.w / CARD.w);
    this.pile.add(card.group);
    if (image) card.ready = this.face(card, image);
    return card;
  }
  private face({ front, group }: Pick<Card, "front" | "group">, image: Image): Promise<void> {
    return image
      .then((src) => this.loader.loadAsync(src))
      .then((map) => {
        if (this.dead || !group.parent) return map.dispose();
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = 8;
        front.material.map?.dispose();
        front.material.map = map;
        front.material.needsUpdate = true;
        front.visible = true;
        this.wake();
      })
      .catch((e) => console.warn("The face of a card could not be painted", e));
  }
  private drop(card: Card) {
    this.clear(card.group);
    card.group.removeFromParent();
  }
  /** Where the next card of a pile with this many cards lies. */
  private place(pile: PileName, count: number) {
    const at = this.layout[pile];
    return { x: at.x + loose(count, 4) * 0.06, y: at.y + loose(count, 5) * 0.06, z: CLOTH + count * CARD.thick + 0.03, turn: loose(count, 6) * 0.03 };
  }
  private count(pile: PileName, count: number) {
    this.bodies[pile].count = Math.max(0, count);
    this.tops[pile].position.z = CLOTH + count * CARD.thick + 0.06;
  }
  /** Leaves every card where the current state says. */
  private settle() {
    const { deck, open } = this.state;
    this.count("deck", deck);
    this.count("open", open);
    this.lid.group.visible = deck > 0;
    const top = this.place("deck", deck);
    this.lid.group.position.set(top.x, top.y, top.z);
    this.lid.group.rotation.z = top.turn;
    while (this.shown.length > Math.min(2, open)) this.drop(this.shown.shift()!);
    this.shown.forEach(({ group }, i) => {
      const at = this.place("open", open - (this.shown.length - 1 - i));
      group.position.set(at.x, at.y, at.z);
      group.rotation.set(0, 0, at.turn);
    });
    this.wake();
  }

  /** One movement after the other; when many are waiting, they go faster. */
  private queue(state: Piles, job: (ms: number, alive: () => boolean) => Promise<void>) {
    const round = this.round, alive = () => !this.dead && round === this.round;
    this.state = state;
    this.waiting++;
    this.chain = this.chain.then(async () => {
      if (alive()) await job(this.waiting > 1 ? 190 : 620, alive);
      this.waiting--;
    });
    return this.chain;
  }
  get quiet() {
    return !this.waiting && !this.held;
  }
  /** Any lower and a card on its edge would cut through the pile it leaves. */
  private fly({ group }: Card, to: { x: number; y: number; z: number; turn: number }, flip: number, ms: number, lift = 0.9) {
    const from = group.position.clone(), turn = group.rotation.z, side = group.rotation.y;
    return this.run(ms, (t) => {
      const e = ease(t);
      group.position.set(mix(from.x, to.x, e), mix(from.y, to.y, e), mix(from.z, to.z, e) + Math.sin(Math.PI * t) * lift);
      group.rotation.y = mix(side, flip, e);
      group.rotation.z = mix(turn, to.turn, e);
    });
  }
  private lay(card: Card, pile: PileName, count: number) {
    const at = this.place(pile, count);
    card.group.position.set(at.x, at.y, at.z);
    card.group.rotation.set(0, pile === "deck" ? Math.PI : 0, at.turn);
    return card;
  }

  /** Takes the card on top of the deck, turns it and leaves it on the other pile. */
  forward(state: Piles) {
    const held = this.held?.pile === "deck" ? this.held.card : undefined;
    this.held = undefined;
    return this.queue(state, async (ms, alive) => {
      const card = held ?? this.lay(this.card(state.top), "deck", state.deck + 1);
      await card.ready;
      if (!alive()) return;
      this.count("deck", state.deck);
      this.lid.group.visible = state.deck > 0;
      await this.fly(card, this.place("open", state.open), 0, held ? ms * 0.6 : ms);
      if (!alive()) return;
      this.shown.push(card);
      this.rest(state);
    });
  }
  /** Returns the last turned card to the deck. */
  backward(state: Piles) {
    this.held = undefined;
    return this.queue(state, async (ms, alive) => {
      const card = this.shown.pop();
      if (state.under && this.shown.length < 2) this.shown.unshift(this.lay(this.card(state.under), "open", state.open - 1));
      if (card) await this.fly(card, this.place("deck", state.deck), Math.PI, ms);
      if (!alive()) return;
      if (card) this.drop(card);
      this.rest(state);
    });
  }
  /** Turns the card on top upside down: it shows its back for a moment and returns with the other face. */
  turn(state: Piles) {
    return this.queue(state, async (ms, alive) => {
      const card = this.shown.at(-1);
      if (!card || !state.top) return;
      const at = this.place("open", state.open);
      await this.fly(card, { ...at, z: at.z + 1.2 }, Math.PI, ms * 0.6, 0);
      if (!alive()) return;
      await this.face(card, state.top);
      if (!alive()) return;
      await this.fly(card, at, Math.PI * 2, ms * 0.6, 0);
      if (alive()) this.rest(state);
    });
  }
  /** Pulls a card out of the middle of a pile and leaves it on top of the turned ones. */
  pick(state: Piles, from: PileName, depth: number) {
    return this.queue(state, async (ms, alive) => {
      const card = this.lay(this.card(state.top), from, depth);
      await card.ready;
      if (!alive()) return;
      const at = this.place(from, depth);
      await this.fly(card, { ...at, y: at.y - this.layout.deck.h * 0.8, turn: -0.12 }, card.group.rotation.y, ms, 0);
      if (!alive()) return;
      await this.fly(card, this.place("open", state.open), 0, ms);
      if (!alive()) return;
      for (const old of this.shown.splice(0)) this.drop(old);
      if (state.under) this.shown.push(this.card(state.under));
      this.shown.push(card);
      this.rest(state);
      this.burst(card.group);
    });
  }
  /** Joins every card in the deck again and, when asked, mixes them. */
  gather(total: number, mixed: boolean) {
    if (total > this.total) {
      this.total = total;
      this.state = { deck: total, open: 0 };
      this.relay();
    }
    return this.queue({ deck: total, open: 0 }, async (_, alive) => {
      const top = this.shown.pop();
      for (const old of this.shown.splice(0)) this.drop(old);
      this.count("open", 0);
      if (top) await this.fly(top, this.place("deck", total), Math.PI, 420);
      if (!alive()) return;
      if (top) this.drop(top);
      if (mixed && !this.still) await this.riffle(total);
      if (alive()) this.rest({ deck: total, open: 0 });
    });
  }
  /** Cuts the deck in two halves and lets the cards fall one over the other, as hands do. */
  private async riffle(total: number) {
    const { deck, open } = this.layout, middle = (deck.x + open.x) / 2, k = deck.w / CARD.w;
    const step = (total * CARD.thick) / PACKET, half = PACKET / 2;
    const packet = cardPacket(PACKET, this.backMap, step);
    packet.group.scale.set(k, k, 1);
    this.pile.add(packet.group);
    this.count("deck", 0);
    this.lid.group.visible = false;
    const apart = deck.w * 0.74, over = deck.w * 0.3;
    for (let round = 0; round < ROUNDS; round++) {
      const from = round ? middle : deck.x, to = round + 1 < ROUNDS ? middle : deck.x;
      await this.run(1250, (t) => {
        const cut = ease(Math.min(1, t / 0.24)), join = ease(Math.min(1, Math.max(0, (t - 0.76) / 0.24)));
        for (let i = 0; i < PACKET; i++) {
          // The lower half goes to the left; the cards of both halves fall in turns.
          const left = i < half, side = left ? -1 : 1, at = left ? i : i - half, turn = at * 2 + (left ? 0 : 1);
          const fall = ease(Math.min(1, Math.max(0, (t - 0.28 - (0.38 * turn) / PACKET) / 0.1)));
          const held = mix(i, at + 1, cut) * step + 0.3 * cut, lies = turn * step;
          const wide = mix(apart * cut, mix(over, 0, join), fall);
          packet.pose(i, (mix(from, middle, cut) + (to - middle) * join + side * wide) / k, deck.y / k + loose(i, round + 2) * 0.08 * (1 - join), CLOTH + 0.02 + mix(held, lies, fall), side * 0.24 * cut * (1 - fall), side * 0.09 * cut * (1 - join));
        }
        packet.changed();
      });
    }
    this.clear(packet.group);
    packet.group.removeFromParent();
  }
  /** What is on the table once a movement ends, unless the next one is already on its way. */
  private rest(state: Piles) {
    const later = this.state;
    this.state = state;
    this.settle();
    this.state = later;
  }

  /** The person takes the card on top of a pile with the finger. */
  grab(pile: PileName, next?: Image) {
    const { deck } = this.state;
    const card = pile === "deck" ? (next ? this.lay(this.card(next), "deck", deck) : undefined) : this.shown.at(-1);
    if (card) this.held = { card, pile };
    return !!card;
  }
  drag(x: number, y: number) {
    if (!this.held) return;
    const { card, pile } = this.held, l = this.layout;
    const at = this.place(pile, this.state[pile]), way = pile === "deck" ? x : -x;
    const t = Math.min(1, Math.max(0, way / (l.open.x - l.deck.x)));
    card.group.position.set(at.x + x, at.y + y, at.z + 0.5 + Math.sin(Math.PI * t) * 1.1);
    card.group.rotation.y = Math.PI * (pile === "deck" ? 1 - ease(t) : ease(t));
    this.wake();
  }
  /** Lets the card go: it returns to its pile. */
  release() {
    const held = this.held;
    if (!held) return;
    this.held = undefined;
    const { card, pile } = held, state = this.state;
    void this.queue(state, async (_, alive) => {
      await this.fly(card, this.place(pile, state[pile]), pile === "deck" ? Math.PI : 0, 260, 0);
      if (alive() && pile === "deck") this.drop(card);
    });
  }
}
