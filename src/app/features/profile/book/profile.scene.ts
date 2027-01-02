import { Group } from "three";
import * as papers from "../../../shared/book/papers";
import { TableScene } from "../../../shared/book/table.scene";
import { cardSpots, layoutFor } from "./layout";

/** What the pages say: the nights so far, the name on the card and the faces already found. */
export interface ProfilePages {
  name: string;
  total: number;
  path: readonly { card_id: string }[];
  /** Image of each major arcana found, in the order of the deck. */
  faces: readonly (string | undefined)[];
}

/** The account of a person in their own book: their card, and the arcana that already came to them. */
export class ProfileScene extends TableScene {
  private frame!: HTMLImageElement;
  private readonly portrait = new Group();
  private readonly deck = new Group();
  private pages: ProfilePages = { name: "", total: 0, path: [], faces: [] };
  private looking: "left" | "right" = "left";

  private get layout() {
    return layoutFor(this.kind);
  }
  protected viewOf() {
    return this.layout[this.looking];
  }
  async build() {
    const [frame] = await Promise.all([this.picture("images/ui/card-front.webp"), this.prepare()]);
    if (this.dead) return;
    this.frame = frame;
    this.leftPage.material.map = papers.diaryPage(this.paper, true);
    this.rightPage.material.map = papers.diaryPage(this.paper, false);
    this.left.add(this.portrait);
    this.right.add(this.deck);
    this.begin();
  }
  protected arrange() {
    const l = this.layout, wide = this.kind === "wide";
    for (const name of ["title", "who", "doors"] as const) this.holder(name, l[name], this.left);
    for (const name of ["found", "cards"] as const) this.holder(name, l[name], this.right);
    this.holder("ticket", l.ticket, this.addTicket(l.ticket).parent!);
    this.scatter(
      wide
        ? [[4.2, 3, "#8c1d31", "#e9bd72", -5.6, 3.2, -0.5, 0.2], [3.4, 4.4, "#efe3c8", "#a87a35", 6, 2.6, -0.5, -0.2], [4.4, 3, "#6a1626", "#c9a25e", 5.3, -3.2, -0.48, 0.16]]
        : [[4.4, 3.2, "#8c1d31", "#e9bd72", -3.8, 4.1, -0.5, 0.2], [4.2, 3.2, "#efe3c8", "#a87a35", 3, -4.2, -0.46, -0.12]],
      wide ? [[6.4, -0.6, -0.35], [-6.3, -1.4, 0.3]] : [],
      wide ? [["bouquet", 1.8, 6.3, -2.6, 0.2, -0.2], ["letter-stamped", 1.9, 6.4, 3, 0.06, -0.12], ["key-tilted", 1.1, -6.2, 1.5, 0.16, 0.25], ["butterfly", 0.85, -4.9, 3.5, 0.34, 0.2]] : [["butterfly", 0.8, -0.4, 3.5, 0.34, -0.2]],
    );
    void this.paint();
    this.book.rotation.z = l.turn;
  }
  show(pages: ProfilePages) {
    this.pages = pages;
    void this.paint();
  }
  private async paint() {
    const { pages, layout: l } = this, { total } = pages;
    const faces = await Promise.all(pages.faces.map((src) => (src ? this.load(src) : undefined)));
    // Something newer was asked while the faces were arriving.
    if (this.dead || pages !== this.pages || l !== this.layout) return faces.forEach((map) => map?.dispose());
    this.clear(this.portrait);
    this.clear(this.deck);
    const at = l.portrait;
    this.portrait.add(this.put(this.sheet(papers.nameless(this.paper, this.frame, pages.path, total, pages.name), at.w, at.h, 0.03, { transparent: true, bumpScale: 0 }), at));
    cardSpots(total, l).forEach((spot, i) => {
      const map = faces[i];
      // Those still to come wait face down, in the shade.
      const card = this.sheet(map ?? this.backMap, spot.w, spot.h, map ? 0.03 : 0.008, map ? { bumpScale: 0, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.3 } : { bumpScale: 0, transparent: true, opacity: 0.5, color: "#e0c0a0" });
      card.castShadow = !!map;
      this.deck.add(this.put(card, { ...spot, z: map ? 0.1 : 0.07, turn: map ? Math.sin(i * 12.9) * 0.05 : 0 }));
    });
    this.wake();
  }
  look(at: "left" | "right") {
    this.looking = at;
    this.move();
  }
}
