import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import * as papers from "../../../shared/book/papers";
import { ease, mix, out, TableScene } from "../../../shared/book/table.scene";
import { cardPlaces, layoutFor } from "./layout";

/** What the reading has on the table: cards to turn, or a drawing already finished. */
export interface Dealt { cards: readonly { image: string; position: string }[]; drawing: boolean }
const SEAL = "images/diary/seal-rose.webp";
/** Where the deck is, out of the picture, and where papers leave to. */
const DECK = { x: -9, y: 4.5, z: 2.4 };
const AWAY = -9.5;

/** A reading: the cards are dealt on the cloth and the interpretation arrives in a sealed envelope. */
export class ReadingScene extends TableScene {
  private dealt: Dealt = { cards: [], drawing: false };
  private groups: { holder: Group; group: Group }[] = [];
  private up = new Set<number>();
  private letter = new Group();
  private envelope = new Group();
  private sealed = false;
  /** The letter and its envelope only come after the reading has arrived. */
  private arrived = false;
  private to = "";
  private looking: "cards" | "letter" = "cards";

  private get layout() {
    return layoutFor(this.kind);
  }
  protected viewOf() {
    return this.layout[this.looking];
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
    const slip = (at: typeof l.question, tint: string) => {
      pile.add(this.put(this.sheet(papers.card(paper, at.w, at.h, tint, "#e9bd72"), at.w, at.h, 0.03), { ...at, x: at.x + 0.07, y: at.y - 0.07, z: at.z - 0.04, turn: at.turn - 0.014 }));
      pile.add(this.put(this.sheet(papers.letter(paper, at), at.w, at.h, 0.04), at));
    };
    slip(l.question, "#8c1d31");
    if (this.dealt.drawing) slip(l.drawing, "#25335c");
    this.holder("question", l.question, pile);
    this.holder("drawing", l.drawing, pile);
    this.holder("page", l.page, pile, 0.06);
    this.holder("envelope", l.envelope, pile, 0.06);
    this.holder("ticket", l.ticket, pile);
    l.tabs.forEach((at, i) => this.holder(`tab-${i}`, at, pile, 0.14));
    pile.add(this.addTicket(l.ticket));
    this.layTabs(l.tabs, pile);

    this.groups = [];
    cardPlaces(this.dealt.cards.length, l).forEach(({ card: at, label, result }, i) => {
      const { image, position } = this.dealt.cards[i], { group, front } = this.playingCard();
      const holder = this.put(new Group(), at).add(group);
      group.scale.setScalar(at.w / 2.1);
      group.rotation.y = this.up.has(i) ? 0 : Math.PI;
      this.paintFront(front, image);
      this.groups.push({ holder, group });
      pile.add(holder, this.put(this.sheet(papers.label(paper, position, label), label.w, label.h, 0.02), label));
      this.holder(`card-${i}`, { ...at, z: 0.1 }, pile);
      this.holder(`result-${i}`, result, pile);
    });

    this.letter = new Group();
    this.envelope = new Group();
    const page = this.put(this.sheet(papers.letter(paper, l.page), l.page.w, l.page.h, 0.06), l.page);
    const under = this.put(this.sheet(papers.card(paper, l.page.w * 0.98, l.page.h * 0.98, "#25335c", "#d9b36c"), l.page.w * 0.98, l.page.h * 0.98, 0.03), { ...l.page, x: l.page.x + 0.08, y: l.page.y - 0.09, z: 0, turn: 0.014 });
    this.letter.add(under, page);
    const cover = this.put(this.sheet(papers.envelope(paper, l.envelope, this.to), l.envelope.w, l.envelope.h, 0.05), l.envelope);
    this.envelope.add(cover);
    void this.load(SEAL).then((map) => {
      if (this.dead || !cover.parent) return map.dispose();
      const seal = this.sheet(map, 1.15, (1.15 * map.image.height) / map.image.width, 0.03, { roughness: 0.4, bumpScale: 0 });
      seal.position.set(0, -l.envelope.h * 0.06, 0.1);
      cover.add(seal);
      this.wake();
    });
    pile.add(this.letter, this.envelope);
    this.placeLetter(this.sealed ? 0 : 1);

    this.scatter(
      wide ? [[3.2, 4.2, "#25335c", "#c9a25e", 6.2, -2.6, -0.5, 0.2], [3.4, 3, "#8c1d31", "#e9bd72", -6.9, 3.2, -0.5, 0.25]] : [[3.4, 3, "#25335c", "#c9a25e", -4.9, 4.7, -0.5, 0.2], [3.4, 4, "#8c1d31", "#e9bd72", 5, -4.6, -0.5, 0.2]],
      wide ? [[-0.1, -3.5, 0.5]] : [[-0.1, -4.4, 0.35]],
      wide
        ? [["rose", 1.7, 6.5, -3.1, 0.3, -0.3], ["butterfly-side", 1.05, -6.75, 2.55, 0.3, 0.25], ["key", 1.0, -6.7, -3.1, 0.1, 0.5]]
        : [["butterfly", 0.9, -5.4, 4.25, 0.3, 0.3], ["bow", 0.9, 5.3, -4.75, 0.3, -0.2]],
    );
  }
  private paintFront(front: Mesh<PlaneGeometry, MeshStandardMaterial>, image: string) {
    front.visible = false;
    this.loader.load(image, (map) => {
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      front.material.map = map;
      front.material.needsUpdate = true;
      front.visible = true;
      this.wake();
    });
  }

  /** Deals a reading, one card after the other, with the faces down. */
  async deal(dealt: Dealt, to: string) {
    this.dealt = dealt;
    this.to = to;
    this.up.clear();
    this.arrived = true;
    this.relay();
    this.wake();
    const spots = this.groups.map(({ holder }) => ({ holder, to: holder.position.clone(), turn: holder.rotation.z }));
    await Promise.all(
      spots.map(({ holder, to: at, turn }, i) =>
        this.run(700 + i * 260, (t) => {
          const k = out(Math.max(0, (t * (700 + i * 260) - i * 260) / 700));
          holder.position.set(mix(DECK.x, at.x, k), mix(DECK.y, at.y, k), mix(DECK.z, at.z, k * k));
          holder.rotation.z = mix(turn + 2.4, turn, k);
        }),
      ),
    );
  }
  async reveal(index: number) {
    const card = this.groups[index];
    if (!card || this.up.has(index)) return;
    this.up.add(index);
    await this.run(950, (t) => {
      card.group.rotation.y = Math.PI * (1 - ease(t));
      card.group.position.z = Math.sin(Math.PI * t) * 1.7;
    });
    this.burst(card.holder);
  }
  /** Brings the sealed envelope, or takes it away from over the letter. */
  async seal(sealed: boolean) {
    if (this.sealed === sealed) return;
    this.sealed = sealed;
    if (!sealed) this.burst(this.envelope.children[0]);
    await this.run(900, (t) => this.placeLetter(sealed ? 1 - ease(t) : ease(t)));
    await this.painted();
  }
  /** From 0, closed in the envelope, to 1, open on the table. */
  private placeLetter(t: number) {
    this.envelope.visible = this.arrived && t < 1;
    this.envelope.position.set(0, mix(0, AWAY, t), Math.sin(Math.PI * t) * 1.2);
    this.envelope.rotation.z = -0.12 * t;
    this.letter.visible = this.arrived && !this.sealed && t > 0;
    this.letter.position.set(0, mix(-2.5, 0, out(t)), mix(-0.2, 0, t));
  }
  look(at: "cards" | "letter") {
    this.looking = at;
    this.move();
  }
}
