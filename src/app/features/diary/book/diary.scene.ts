import { Group, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace } from "three";
import * as papers from "../../../shared/book/papers";
import { ease, mix, Paper, TableScene } from "../../../shared/book/table.scene";
import { cardSpots, layoutFor, Spread } from "./layout";

export interface FilmPlace { name: string; image: string; focus: string }
export interface DiarySpread { kind: Spread; cards: readonly { image: string }[]; stickers: readonly string[]; ticket: string }
interface Laid { group: Group; front: Mesh<PlaneGeometry, MeshStandardMaterial> }

/** The diary of the person: one reading on each double page. */
export class DiaryScene extends TableScene {
  private readonly leaves = { left: new Group(), right: new Group() };
  private readonly corners = new Map<"previous" | "next", Object3D>();
  private readonly tabGroup = new Group();
  private frames: papers.Frame[] = [];
  private slots = 0;
  private photo!: HTMLImageElement;
  private cards: Laid[] = [];
  private spread: DiarySpread = { kind: "empty", cards: [], stickers: [], ticket: "" };
  private tabs: { names: readonly string[]; active: number } = { names: [], active: 0 };
  private can = { previous: false, next: false };
  private looking: "left" | "right" = "left";

  private get layout() {
    return layoutFor(this.kind);
  }
  protected viewOf() {
    return this.layout[this.looking];
  }
  protected blankPage() {
    return papers.blankPage(this.paper);
  }

  async build(places: readonly FilmPlace[], photo: string) {
    const [images, picture] = await Promise.all([Promise.all(places.map((p) => papers.picture(p.image))), papers.picture(photo), this.prepare()]);
    if (this.dead) return;
    this.photo = picture;
    this.slots = places.length;
    this.frames = places.map((p, i) => {
      const [fx, fy] = p.focus.split(" ").map((x) => parseFloat(x) / 100);
      return { name: p.name, image: images[i], fx, fy };
    });
    this.left.add(this.leaves.left);
    this.right.add(this.leaves.right);
    this.begin();
  }

  protected arrange() {
    const l = this.layout, wide = this.kind === "wide";
    this.addFilm(this.frames, this.slots, l.film);
    this.holder("film", l.film, this.pile);
    this.holder("head", l.head, this.left);
    this.holder("cards", l.cards, this.left, 0.2);
    this.holder("ticket", l.ticket, this.left);
    this.holder("letter", l.letter, this.right, 0.05);
    this.holder("notes", l.notes, this.right);
    this.holder("list-left", l.listLeft, this.left);
    this.holder("list-right", l.listRight, this.right);
    this.holder("previous", l.previous, this.left);
    this.holder("next", l.next, wide ? this.right : this.left);
    l.tabs.forEach((at, i) => this.holder(`tab-${i}`, at, wide ? this.right : this.left, 0.14));
    for (const [name, at] of [["previous", l.previous], ["next", l.next]] as const) {
      const old = this.corners.get(name);
      if (old) {
        old.removeFromParent();
        this.clear(old);
      }
      const holder = new Group().add(this.put(this.sheet(papers.corner(this.paper, at, name === "next"), at.w, at.h, 0.08), at));
      holder.visible = this.can[name];
      this.corners.set(name, holder);
      (name === "next" && wide ? this.right : this.left).add(holder);
    }
    (wide ? this.right : this.left).add(this.tabGroup);
    this.scatter(
      wide
        ? [[4.2, 3, "#25335c", "#c9a25e", -4.6, 3.35, -0.5, 0.2], [3.4, 4.4, "#efe3c8", "#a87a35", 5.1, 2.9, -0.5, -0.2], [4.4, 3, "#26345e", "#c9a25e", 4.6, -3.1, -0.48, 0.16], [3.2, 4.2, "#8c1d31", "#e9bd72", -5.1, -2.4, -0.5, -0.14]]
        : [[4.4, 3.2, "#25335c", "#c9a25e", -3.8, 4.1, -0.5, 0.2], [4.2, 3.2, "#efe3c8", "#a87a35", 2.6, -4.7, -0.46, -0.12], [3.6, 3, "#8c1d31", "#e9bd72", 4.4, 3.9, -0.5, 0.14]],
      wide ? [[6.1, -1.3, -0.4]] : [[1.3, -4.7, -0.5], [4.1, -4.9, 0.3]],
      wide
        ? [["bouquet", 1.9, 6, -2.75, 0.2, -0.2], ["letter-stamped", 1.9, 5.9, 3.35, 0.06, -0.12], ["butterfly", 1.05, -5.5, 3.2, 0.34, 0.3]]
        : [["rose", 1.4, 2.5, -4.5, 0.3, -0.3], ["butterfly-side", 0.9, 4.8, 3.5, 0.34, -0.25]],
    );
    this.paintTabs();
    this.paint("left");
    this.paint("right");
    this.book.rotation.z = l.turn;
  }

  /** Puts on one page what the open spread has for it. */
  private paint(side: "left" | "right") {
    const { spread: s, layout: l } = this, page = side === "left" ? this.leftPage : this.rightPage, leaf = this.leaves[side];
    page.material.map?.dispose();
    page.material.map = papers.diaryPage(this.paper, side === "left", side === "right" && s.kind === "reading" ? l.lines : undefined);
    page.material.needsUpdate = true;
    this.clear(leaf);
    if (s.kind === "index") return this.wake();
    if (side === "right") {
      const under = this.put(this.sheet(papers.card(this.paper, l.letter.w * 0.97, l.letter.h * 0.96, "#8c1d31", "#e9bd72"), l.letter.w * 0.97, l.letter.h * 0.96, 0.03), { ...l.letter, x: l.letter.x + 0.06, y: l.letter.y - 0.07, z: 0.06, turn: 0.022 });
      const note = this.put(this.sheet(papers.letter(this.paper, l.letter), l.letter.w, l.letter.h, 0.06), l.letter);
      leaf.add(under, note);
      this.tape(note, "#c49a4c", 0.3, l.letter.h / 2, -0.06);
      if (s.stickers[1]) this.stick(leaf, s.stickers[1], 0.85, 4.55, 0.08, 0.2, 0.2);
    } else {
      this.cards = [];
      if (s.kind === "empty") {
        const photo = this.put(this.sheet(papers.photo(this.paper, this.photo, l.photo), l.photo.w, l.photo.h, 0.05), l.photo);
        this.tape(photo, "#a5182f", 0, l.photo.h / 2, -0.07);
        leaf.add(photo);
      }
      if (s.ticket) leaf.add(this.put(this.sheet(papers.ticket(this.paper, s.ticket, l.ticket, true), l.ticket.w, l.ticket.h, 0.05), l.ticket));
      const spots = cardSpots(s.cards.length, l);
      s.cards.forEach(({ image }, i) => {
        const { group, front } = this.playingCard(), at = spots[i], holder = this.put(new Group(), at);
        group.scale.setScalar(at.w / 2.1);
        holder.add(group);
        this.cards.push({ group, front });
        leaf.add(holder);
        front.visible = false;
        this.loader.load(image, (map) => {
          map.colorSpace = SRGBColorSpace;
          map.anisotropy = 8;
          front.material.map = map;
          front.material.needsUpdate = true;
          front.visible = true;
          this.wake();
        });
        this.tape(holder, i % 2 ? "#c49a4c" : "#a5182f", 0, at.h / 2 - 0.02, i % 2 ? 0.1 : -0.08, 0.6);
      });
      // On narrow screens both corners that turn the page are on this side.
      if (s.stickers[0] && this.kind === "wide") this.stick(leaf, s.stickers[0], 0.74, -0.6, -2.88, 0.22, 0.15);
    }
    this.wake();
  }
  private tape(on: Object3D, colour: string, x: number, y: number, turn: number, size = 1) {
    const strip = this.sheet(papers.tape(colour), 0.95 * size, 0.29 * size, 0.01, { transparent: true, opacity: 0.94 });
    strip.position.set(x, y, 0.09);
    strip.rotation.z = turn;
    on.add(strip);
  }
  private stick(leaf: Group, image: string, w: number, x: number, y: number, z: number, turn: number) {
    const place = new Group();
    leaf.add(place);
    void this.load(image).then((map) => {
      if (this.dead || !place.parent) return map.dispose();
      const k = w / Math.max(map.image.width, map.image.height);
      const mesh: Paper = this.sheet(map, map.image.width * k, map.image.height * k, 0.04, { roughness: 0.5, bumpScale: 0 });
      mesh.position.set(x, y, z);
      mesh.rotation.z = turn;
      place.add(mesh);
      this.wake();
    });
  }
  private paintTabs() {
    this.clear(this.tabGroup);
    this.tabs.names.forEach((name, i) => {
      const at = this.layout.tabs[i], out = i === this.tabs.active ? 0.08 : 0;
      const wide = this.kind === "wide";
      this.tabGroup.add(this.put(this.sheet(papers.tab(this.paper, name, at, i === this.tabs.active), at.w, at.h, 0.01), { ...at, x: at.x + (wide ? out : 0), y: at.y + (wide ? 0 : out) }));
    });
  }

  setTabs(names: readonly string[], active: number) {
    this.tabs = { names, active };
    this.paintTabs();
    this.wake();
  }
  setCorners(previous: boolean, next: boolean) {
    this.can = { previous, next };
    for (const [name, holder] of this.corners) holder.visible = this.can[name];
    this.wake();
  }
  /** Opens another spread; `delta` says to which side the leaf goes, and zero changes the pages in place. */
  async turnTo(spread: DiarySpread, delta: number) {
    this.spread = spread;
    if (delta) await this.turnLeaf(delta > 0, (side) => this.paint(side));
    else {
      this.paint("left");
      this.paint("right");
    }
  }
  /** Turns one of the cards face down, or up again. */
  async flip(index: number, down: boolean) {
    const card = this.cards[index];
    if (!card) return;
    const from = card.group.rotation.y, to = down ? Math.PI : 0;
    await this.run(620, (t) => {
      card.group.rotation.y = mix(from, to, ease(t));
      card.group.position.z = Math.sin(Math.PI * t) * 1.1;
    });
  }
  look(at: "left" | "right") {
    this.looking = at;
    this.move();
  }
}
