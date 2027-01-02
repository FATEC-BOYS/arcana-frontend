import { Group } from "three";
import * as papers from "../../../shared/book/papers";
import { CARD, CLOTH, loose, stack } from "../../../shared/book/stack";
import { ease, mix, out, TableScene } from "../../../shared/book/table.scene";
import { fan, layoutFor } from "./layout";

const DECK = 78;
/** Where the envelope comes from, and how small the note gets to fit in it. */
const AWAY = -9.5, FOLDED = 0.62;

/** The person writes a note to the cards; it leaves in a sealed envelope. */
export class SetupScene extends TableScene {
  /** The most cards a spread takes, and how many are out of the deck now. */
  private most = 0;
  private count = 0;
  private cards: Group[] = [];
  private round = 0;
  private note = new Group();
  private envelope = new Group();
  private seal = new Group();
  private sealed = false;
  private to = "";

  private get layout() {
    return layoutFor(this.kind);
  }
  protected viewOf() {
    return this.layout.view;
  }
  protected blankPage() {
    return papers.blankPage(this.paper);
  }
  async build(most: number, to: string) {
    this.most = most;
    this.to = to;
    await this.prepare(false);
    this.begin();
  }

  protected arrange() {
    const l = this.layout, wide = this.kind === "wide", { paper, pile } = this;
    this.round++;
    pile.add(this.put(this.sheet(papers.card(paper, l.title.w, l.title.h, "#8c1d31", "#e9bd72"), l.title.w, l.title.h, 0.03), { ...l.title, x: l.title.x + 0.07, y: l.title.y - 0.08, z: -0.05, turn: -0.006 }));
    pile.add(this.put(this.sheet(papers.letter(paper, l.title), l.title.w, l.title.h, 0.04), l.title));

    const page = { ...l.page, x: 0, y: 0 };
    this.note = new Group().add(
      this.put(this.sheet(papers.card(paper, page.w, page.h, "#25335c", "#d9b36c"), page.w, page.h, 0.03), { ...page, x: 0.08, y: -0.09, z: 0, turn: 0.012 }),
      this.put(this.sheet(papers.letter(paper, page), page.w, page.h, 0.05), page),
    );
    this.note.position.set(l.page.x, l.page.y, 0);
    const { cover, seal } = this.closedEnvelope(l.envelope, this.to);
    this.envelope = new Group().add(cover);
    this.seal = seal;
    pile.add(this.note, this.envelope);
    this.placeNote(this.sealed ? 1 : 0);
    this.press(this.sealed ? 1 : 0);

    this.holder("title", l.title, pile);
    this.holder("page", page, this.note, 0.06);
    this.holder("caption", l.caption, pile);
    this.holder("ticket", l.ticket, pile);
    l.spreads.forEach((at, i) => this.holder(`spread-${i}`, at, pile, 0.14));
    this.layTabs(l.spreads, pile, "spreads", true, papers.gilded);
    pile.add(this.addTicket(l.ticket));

    pile.add(stack(l.deck, DECK, 0.96));
    const back = (w: number) => {
      const { group } = this.playingCard();
      group.scale.setScalar(w / CARD.w);
      group.rotation.y = Math.PI;
      pile.add(group);
      return group;
    };
    back(l.deck.w).position.set(l.deck.x, l.deck.y, this.top);
    this.cards = Array.from({ length: this.most }, () => back(l.drawn.w));
    this.cards.forEach((card, i) => {
      const at = this.place(i);
      card.position.set(at.x, at.y, at.z);
      card.rotation.z = at.turn;
      card.visible = i < this.count;
    });

    this.scatter(
      wide ? [[3.2, 4.2, "#25335c", "#c9a25e", 6.2, -2.6, -0.5, 0.2], [3.4, 3, "#8c1d31", "#e9bd72", -6.9, 3.2, -0.5, 0.25]] : [[3.4, 3, "#25335c", "#c9a25e", -2, 4.9, -0.5, 0.2]],
      [],
      wide
        ? [["rose", 1.7, 6.5, -3.1, 0.3, -0.3], ["butterfly-side", 1.05, -6.75, 2.7, 0.3, 0.25], ["key", 1, -6.7, -3, 0.1, 0.5]]
        : [["butterfly", 0.8, 2.35, 4.3, 0.3, -0.3]],
    );
  }
  private get top() {
    return CLOTH + DECK * CARD.thick + 0.03;
  }
  /** A card in the spread or, when the spread does not take it, on the deck. */
  private place(i: number) {
    const l = this.layout;
    return i < this.count ? fan(i, this.count, l) : { x: l.deck.x, y: l.deck.y, z: this.top + 0.01, turn: loose(i, 6) * 0.03 };
  }

  /** Takes cards out of the deck, or returns them, until the spread has this many. */
  async choose(count: number) {
    if (count === this.count) return;
    this.count = count;
    const round = ++this.round;
    await Promise.all(
      this.cards.map((card, i) => {
        const from = card.position.clone(), turn = card.rotation.z, at = this.place(i), wait = i * 140, ms = 620;
        const moving = card.visible || i < count;
        return this.run(wait + ms, (t) => {
          if (round !== this.round) return;
          const e = ease(Math.max(0, (t * (wait + ms) - wait) / ms));
          card.visible = moving && (i < count || e < 1);
          card.position.set(mix(from.x, at.x, e), mix(from.y, at.y, e), mix(from.z, at.z, e) + Math.sin(Math.PI * e) * 0.9);
          card.rotation.z = mix(turn, at.turn, e);
        });
      }),
    );
  }

  /** Closes the note in the envelope and seals it, or gives it back to the person. */
  async close(sealed: boolean) {
    if (this.sealed === sealed) return;
    this.sealed = sealed;
    if (!sealed) return this.run(800, (t) => this.placeNote(1 - ease(t)));
    this.press(0);
    await this.run(1100, (t) => this.placeNote(ease(t)));
    await this.run(420, (t) => this.press(t));
    if (this.envelope.children[0]) this.burst(this.envelope.children[0]);
    await this.run(500, () => undefined);
  }
  /** From 0, open on the table, to 1, inside the envelope. */
  private placeNote(t: number) {
    const fold = Math.min(1, t / 0.6), come = out(Math.max(0, (t - 0.25) / 0.75));
    this.note.scale.set(mix(1, FOLDED, fold), mix(1, FOLDED, fold), 1);
    this.note.visible = t < 1;
    this.envelope.visible = t > 0.25;
    this.envelope.position.set(0, mix(AWAY, 0, come), Math.sin(Math.PI * come) * 0.9);
    this.envelope.rotation.z = -0.12 * (1 - come);
  }
  /** The wax seal falls on the envelope. */
  private press(t: number) {
    this.seal.visible = t > 0;
    this.seal.position.z = mix(3, 0.1, t * t);
    this.seal.scale.setScalar(mix(1.5, 1, t));
  }
}
