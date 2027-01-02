import { AdditiveBlending, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Shape, ShapeGeometry, SRGBColorSpace } from "three";
import type { Host, Mood } from "../../../shared/host/host.service";
import { stampGrid } from "../../../shared/book/measures";
import * as papers from "../../../shared/book/papers";
import { ease, mix, out, TableScene } from "../../../shared/book/table.scene";
import { layoutFor } from "./layout";

export interface Found { card_id: string; night: string }
export interface FilmPlace { name: string; image: string; focus: string }
/** What the card on the page is showing. */
export type Side = { kind: "blank" } | { kind: "arcana"; image: string } | { kind: "person"; name: string };

/** How far the host stands from the middle of the photograph. */
const HOST_X = 0.29;

/** The home: the card of the night, who receives the person, the places and the stamps. */
export class HomeScene extends TableScene {
  private readonly host = new Group();
  private readonly stampsGroup = new Group();
  private poses = new Map<Mood, Mesh>();
  private hostTicket = 0;
  private readonly stampMeshes = new Map<string, Mesh>();
  private arcana!: Group;
  private front!: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private frame!: HTMLImageElement;
  private salon!: HTMLImageElement;
  private frames: papers.Frame[] = [];
  private cards: readonly { id: string }[] = [];
  private path: readonly Found[] = [];
  private side: Side = { kind: "blank" };
  private looking: "card" | "stamps" = "card";
  private mood: Mood = "smile";
  private hostName = "";
  private tag = new Group();
  private loose: Object3D[] = [];

  private get layout() {
    return layoutFor(this.kind);
  }
  protected viewOf() {
    return this.layout[this.looking];
  }
  protected blankPage() {
    return papers.blankPage(this.paper);
  }

  async build(subtitle: string, places: readonly FilmPlace[], host: Host) {
    const [frame, salon, images] = await Promise.all([
      papers.picture("images/ui/card-front.webp"),
      papers.picture("images/ritual/salon.webp"),
      Promise.all(places.map((p) => papers.picture(p.image))),
      this.prepare(),
    ]);
    if (this.dead) return;
    this.frame = frame;
    this.salon = salon;
    this.frames = places.map((p, i) => {
      const [fx, fy] = p.focus.split(" ").map((x) => parseFloat(x) / 100);
      return { name: p.name, image: images[i], fx, fy };
    });
    this.leftPage.material.map = papers.titlePage(this.paper, this.title, subtitle);
    const card = this.playingCard();
    this.arcana = card.group;
    this.front = card.front;
    this.paintCard();
    await this.setHost(host);
    this.begin();
  }

  private paintCard() {
    this.front.material.map?.dispose();
    const side = this.side;
    if (side.kind === "arcana") {
      this.loader.load(side.image, (map) => {
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = 8;
        if (this.side === side) {
          this.front.material.map = map;
          this.front.material.needsUpdate = true;
          this.wake();
        }
      });
      return;
    }
    this.front.material.map = papers.nameless(this.paper, this.frame, this.path, this.cards.length, side.kind === "person" ? side.name : "");
    this.front.material.needsUpdate = true;
  }

  private async setHost(host: Host) {
    const ticket = ++this.hostTicket;
    const made = new Map<Mood, Mesh>();
    const moods = Object.keys(host.poses) as Mood[];
    const add = async (mood: Mood) => {
      const map = await this.load(host.poses[mood]);
      if (this.dead || ticket !== this.hostTicket) return map.dispose();
      // The pose ends at the waist, where the photograph ends. Both arms fit in it: the raised one
      // whole, over the white border, and the other one behind the card.
      const seen = 0.76, w = 4.3, h = ((w * map.image.height) / map.image.width) * seen;
      const shape = new Shape(), right = 1.52 - HOST_X;
      shape.moveTo(-w / 2, -h / 2).lineTo(right, -h / 2).lineTo(right, h / 2).lineTo(-w / 2, h / 2).closePath();
      const g = new ShapeGeometry(shape);
      const p = g.getAttribute("position"), uv = g.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, mix(1 - seen, 1, p.getY(i) / h + 0.5));
      const mesh = new Mesh(g, new MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, roughness: 0.8, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.16 }));
      mesh.position.y = h / 2;
      mesh.castShadow = true;
      mesh.visible = false;
      made.set(mood, mesh);
      if (this.poses === made) this.host.add(mesh);
    };
    await add(moods[0]);
    if (this.dead || ticket !== this.hostTicket) return;
    this.clear(this.host);
    this.poses = made;
    this.host.add(...made.values());
    this.setMood(moods[0]);
    void Promise.all(moods.slice(1).map(add)).then(() => this.setMood(this.mood));
  }
  /** The figure turns like a paper doll and comes back as the other host. */
  async changeHost(host: Host) {
    await papers.picture(host.poses.smile);
    const x = this.host.position.x;
    // Slides out of the photograph and the other slides in, staying under the card and the label.
    await this.run(220, (t) => (this.host.position.x = x - ease(t) * 0.55));
    await this.setHost(host);
    this.setHostName(host.name);
    this.host.position.x = x + 0.55;
    await this.run(260, (t) => (this.host.position.x = x + (1 - out(t)) * 0.55));
    this.host.position.x = x;
  }
  setMood(mood: Mood) {
    this.wake();
    this.mood = mood;
    if (!this.poses.has(mood)) return;
    for (const [name, mesh] of this.poses) mesh.visible = name === mood;
  }

  /** Puts the loose papers where they belong in this layout. */
  protected arrange() {
    const { layout: l, paper } = this;
    const photo = this.put(this.sheet(papers.photo(paper, this.salon, l.photo), l.photo.w, l.photo.h, 0.05), l.photo);
    const under = this.put(this.sheet(papers.card(paper, l.photo.w, l.photo.h, "#2c3a63", "#d9b36c"), l.photo.w, l.photo.h, 0.03), { ...l.photo, x: l.photo.x + 0.1, y: l.photo.y - 0.07, z: 0.03, turn: l.photo.turn - 0.09 });
    const scale = l.photo.w / 3.35;
    this.host.position.set(HOST_X * scale, -l.photo.h / 2 + 0.16, 0.14);
    this.host.scale.setScalar(scale);
    photo.add(this.host);
    const pins = [[-0.38, 0.49, 0.55, "#a5182f"]] as const;
    for (const [x, y, turn, colour] of pins) {
      const strip = this.sheet(papers.tape(colour), 0.95, 0.29, 0.01, { transparent: true, opacity: 0.94 });
      strip.position.set(x * l.photo.w, y * l.photo.h, 0.07);
      strip.rotation.z = turn;
      photo.add(strip);
    }
    this.put(this.tag, l.tag);
    this.put(this.arcana, l.arcana);
    this.arcana.scale.setScalar(l.arcana.w / 2.1);
    const ticket = this.addTicket(l.ticket);
    this.left.add(under, photo, this.tag, this.arcana);
    this.paintTag();

    const wide = this.kind === "wide";
    const note = this.put(this.sheet(papers.letter(paper, l.note), l.note.w, l.note.h, 0.07), l.note);
    const noteUnder = this.put(this.sheet(papers.card(paper, l.note.w * 0.97, l.note.h * 0.96, "#8c1d31", "#e9bd72"), l.note.w * 0.97, l.note.h * 0.96, 0.03), { ...l.note, x: l.note.x + 0.08, y: l.note.y - 0.08, z: l.note.z - 0.06, turn: l.note.turn + 0.045 });
    const strap = this.sheet(papers.tape("#c49a4c"), 1.15, 0.34, 0.01, { transparent: true, opacity: 0.94 });
    strap.position.set(wide ? 0.5 : -1.6, l.note.h / 2, 0.06);
    strap.rotation.z = -0.07;
    note.add(strap);
    const noteHome = wide ? this.right : this.pile;
    noteHome.add(noteUnder, note);
    this.loose = [under, photo, ticket, noteUnder, note];
    this.right.add(this.stampsGroup);
    this.paintStamps(false);

    this.addFilm(this.frames, this.frames.length, l.film);
    this.scatterAround(wide);
    this.holder("note", l.note, noteHome, 0.05);
    this.holder("sheet", l.sheet, this.right);
    this.holder("ticket", l.ticket, this.left);
    this.holder("caption", l.caption, this.left);
    this.holder("film", l.film, this.pile);
    this.holder("tag", l.tag, this.left);
    this.book.rotation.z = l.turn;
  }
  private scatterAround(wide: boolean) {
    this.scatter(
      wide
        ? [[4.2, 3, "#25335c", "#c9a25e", -4.6, 3.35, -0.5, 0.2], [3.4, 4.4, "#efe3c8", "#a87a35", 5.3, 1.7, -0.5, -0.2], [4.4, 3, "#26345e", "#c9a25e", 4.6, -3.1, -0.48, 0.16], [3.2, 4.2, "#8c1d31", "#e9bd72", -5.1, -2.4, -0.5, -0.14]]
        : [[4.4, 3.2, "#25335c", "#c9a25e", -3.6, -4.9, -0.5, 0.2], [4.2, 3.2, "#efe3c8", "#a87a35", -1.4, -5.2, -0.46, -0.16], [3.6, 3, "#8c1d31", "#e9bd72", 4, -4.3, -0.5, 0.14]],
      wide ? [[6.15, -0.9, -0.5], [5.95, 0.5, -0.18]] : [[5.3, -4.4, -0.5], [1.5, -4.6, 0.2]],
      wide
        ? [["rose", 1.75, 5.85, -3.05, 0.3, -0.35], ["letter-stamped", 2.5, 6.1, 3.15, 0.08, -0.12], ["key-tilted", 1.1, 5.75, 0.15, 0.16, 0.25], ["seal-rose", 0.85, 1.28, 3.12, 0.3, 0.2], ["butterfly", 1.2, -5.55, 3.15, 0.34, 0.3]]
        : [["rose", 1.25, 0.05, -5.75, 0.36, -0.3], ["seal-rose", 0.62, -0.2, -2.62, 0.36, 0.2], ["letter-stamped", 2.1, 3.9, -4.3, 0.1, 0.1], ["butterfly", 0.9, 4.75, 3.0, 0.34, -0.25], ["key-tilted", 1, 1.6, -4.3, 0.14, 0.3]],
    );
  }
  private paintTag() {
    this.clear(this.tag);
    const { tag } = this.layout;
    if (this.hostName) this.tag.add(this.sheet(papers.label(this.paper, this.hostName, tag, true), tag.w, tag.h, 0.03));
  }
  private paintStamps(arriving: boolean) {
    const { sheet } = this.layout;
    const grid = stampGrid(this.cards.length, this.kind);
    const place = (at: { x: number; y: number; w: number; h: number }) => ({ x: sheet.x - sheet.w / 2 + (at.x + at.w / 2) * sheet.w, y: sheet.y + sheet.h / 2 - (at.y + at.h / 2) * sheet.h });
    for (const { card_id, night } of this.path) {
      const i = this.cards.findIndex((c) => c.id === card_id);
      if (i < 0 || this.stampMeshes.has(card_id)) continue;
      const at = grid.stamps[i], w = at.w * sheet.w - 0.04, h = at.h * sheet.h - 0.04, { x, y } = place(at);
      const holder = new Mesh();
      this.stampMeshes.set(card_id, holder);
      void papers.picture(`images/cards/${card_id}.webp`).then((art) => {
        if (this.dead || this.stampMeshes.get(card_id) !== holder) return;
        const map = papers.stamp(this.paper, art, card_id, night, w, h);
        const mesh = this.sheet(map, w, h, 0.025, { bumpScale: 0, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.3 });
        mesh.rotation.z = Math.sin(i * 12.9) * 0.06;
        mesh.position.set(x, y, 0.035);
        this.stampMeshes.set(card_id, mesh);
        this.stampsGroup.add(mesh);
        this.wake();
        if (arriving)
          void this.run(900, (t) => {
            mesh.position.set(mix(-1.3, x, out(t)), mix(0.1, y, out(t)), mix(3.4, 0.035, ease(t)));
            mesh.scale.setScalar(mix(3, 1, out(t)));
          });
      });
    }
    const last = place(grid.nameless), w = grid.nameless.w * sheet.w - 0.06, h = grid.nameless.h * sheet.h - 0.06;
    if (this.cards.length && !this.stampsGroup.getObjectByName("nameless")) {
      const mesh = this.sheet(papers.starStamp(this.paper, w, h), w, h, 0.03);
      mesh.name = "nameless";
      mesh.position.set(last.x, last.y, 0.035);
      mesh.rotation.z = -0.03;
      this.stampsGroup.add(mesh);
      const star = new Mesh(new PlaneGeometry(h * 1.1, h * 1.1), new MeshBasicMaterial({ map: papers.glint(), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.45 }));
      star.position.z = 0.05;
      mesh.add(star);
    }
  }

  setHostName(name: string) {
    this.wake();
    this.hostName = name;
    this.paintTag();
  }
  setCards(cards: readonly { id: string }[]) {
    this.wake();
    this.cards = cards;
    this.rightPage.material.map?.dispose();
    this.rightPage.material.map = papers.stampPage(this.paper, cards, this.layout.sheet, this.kind);
    this.rightPage.material.needsUpdate = true;
    this.clear(this.stampsGroup);
    this.stampMeshes.clear();
    this.paintStamps(false);
    if (this.side.kind !== "arcana") this.paintCard();
  }
  setPath(path: readonly Found[], arriving: boolean) {
    this.wake();
    this.path = path;
    this.paintStamps(arriving && !this.still);
    if (this.side.kind !== "arcana") this.paintCard();
  }
  look(at: "card" | "stamps") {
    this.looking = at;
    this.move();
  }

  /** Lifts the card, spins it and lays it down with its new face. */
  async show(side: Side, celebrate: boolean) {
    this.wake();
    const home = this.layout.arcana, turns = celebrate ? 2 : 1;
    const swapAt = (turns - 0.5) / turns;
    if (side.kind === "arcana") await papers.picture(side.image);
    let swapped = false;
    const high = celebrate ? 4.2 : 1.9, x = celebrate ? home.x - 1.1 : home.x;
    await this.run(celebrate ? 2100 : 950, (t) => {
      const e = ease(t), arc = Math.sin(Math.PI * e * (celebrate ? 0.5 : 1));
      if (!swapped && e >= swapAt) {
        swapped = true;
        this.side = side;
        this.paintCard();
      }
      this.arcana.rotation.y = e * turns * Math.PI * 2;
      this.arcana.position.set(mix(home.x, x, arc), home.y, home.z + high * arc);
      this.arcana.rotation.z = home.turn * (1 - arc);
    });
    if (celebrate) {
      this.burst(this.arcana);
      await this.run(1300, () => undefined);
      await this.run(800, (t) => {
        const e = ease(t);
        this.arcana.position.set(mix(x, home.x, e), home.y, mix(home.z + high, home.z, e));
        this.arcana.rotation.z = home.turn * e;
      });
    }
    this.arcana.rotation.y = 0;
  }

  protected override relay() {
    this.host.removeFromParent();
    for (const o of this.loose) {
      o.removeFromParent();
      this.clear(o);
    }
    super.relay();
    this.setCards(this.cards);
  }
}
