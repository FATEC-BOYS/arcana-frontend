import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, ExtrudeGeometry, FrontSide, Group,
  HemisphereLight, Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, PointLight, Points, PointsMaterial, RepeatWrapping, Scene, Shape, ShapeGeometry, SpotLight, SRGBColorSpace, Texture,
  TextureLoader, Vector2, WebGLRenderer,
} from "three";
import type { Host, Mood } from "../../../shared/host/host.service";
import { frameAt, Kind, Layout, layoutFor, PAGE, PX, Spot, stampGrid, View } from "./layout";
import * as papers from "./papers";

export interface Found { card_id: string; night: string }
export interface FilmPlace { name: string; image: string; focus: string }
export interface BookTexts { title: string; subtitle: string }
/** What the card on the page is showing. */
export type Side = { kind: "blank" } | { kind: "arcana"; image: string } | { kind: "person"; name: string };

const TILT = 0.17;
const FOV = 26;
const BLOCK = 0.3;
/** How far the host stands from the middle of the photograph. */
const HOST_X = 0.29;
const MAJORS = 22;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t: number) => 1 - (1 - t) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
interface Tween { start: number; ms: number; step: (t: number) => void; done: () => void }

/** The diary on the host's table. Draws and moves things; what they mean is decided by the page. */
export class BookScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 60);
  private readonly book = new Group();
  private readonly left = new Group();
  private readonly right = new Group();
  private readonly pile = new Group();
  private readonly host = new Group();
  private readonly arcana = new Group();
  private readonly stampsGroup = new Group();
  private readonly anchors = new Map<string, { element: HTMLElement; holder: Object3D }>();
  private readonly holders: Record<string, Object3D> = {};
  private readonly tweens = new Set<Tween>();
  private readonly candles: { light: PointLight; base: number; seed: number }[] = [];
  private readonly glints: { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; seed: number }[] = [];
  private readonly loader = new TextureLoader();
  private readonly poses = new Map<string, Mesh>();
  private readonly stampMeshes = new Map<string, Mesh>();
  private readonly pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private readonly view: View = { x: 0, y: 0, w: 14, h: 8 };

  private paper!: HTMLImageElement;
  private frame!: HTMLImageElement;
  private salon!: HTMLImageElement;
  private paperMap!: Texture;
  private frames: papers.Frame[] = [];
  private frameMeshes: Mesh<PlaneGeometry, MeshStandardMaterial>[] = [];
  private front!: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private ticketMesh!: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private titlePage!: Mesh<BufferGeometry, MeshStandardMaterial>;
  private stampPage!: Mesh<BufferGeometry, MeshStandardMaterial>;
  private motes!: Points<BufferGeometry, PointsMaterial>;
  private sparks?: { points: Points<BufferGeometry, PointsMaterial>; speed: Float32Array; born: number };

  private kind: Kind = "wide";
  private layout: Layout = layoutFor("wide");
  private cards: readonly { id: string }[] = [];
  private path: readonly Found[] = [];
  private side: Side = { kind: "blank" };
  private ticketState = { text: "", enabled: false };
  private lit = -1;
  private raised = false;
  private frameId = 0;
  private last = 0;
  private size = { w: 1, h: 1 };
  private closed = 1;
  private dead = false;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly texts: BookTexts,
    private readonly still: boolean,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new Color("#0d0508");
    this.scene.add(this.pile, this.book);
    this.book.add(this.left, this.right);
  }

  /** Loads the materials and lays everything on the table, with the book still closed. */
  async build(places: readonly FilmPlace[], host: Host) {
    const [paper, frame, salon, leather, leatherNormal, table, back, ...images] = await Promise.all([
      papers.picture("images/book/paper.webp"),
      papers.picture("images/ui/card-front.webp"),
      papers.picture("images/ritual/salon.webp"),
      this.load("images/book/leather.webp"),
      this.load("images/book/leather-normal.webp", false),
      this.load("images/ritual/table.webp"),
      this.load("images/ui/card-back.webp"),
      ...places.map((p) => papers.picture(p.image)),
    ] as const);
    await papers.fonts();
    if (this.dead) return;
    this.paper = paper as HTMLImageElement;
    this.frame = frame as HTMLImageElement;
    this.salon = salon as HTMLImageElement;
    this.frames = places.map((p, i) => {
      const [fx, fy] = p.focus.split(" ").map((x) => parseFloat(x) / 100);
      return { name: p.name, image: images[i] as HTMLImageElement, fx, fy };
    });
    this.paperMap = await this.load("images/book/paper.webp", false);
    this.paperMap.wrapS = this.paperMap.wrapT = RepeatWrapping;
    this.light();
    this.table(table as Texture);
    this.cover(leather as Texture, leatherNormal as Texture);
    this.buildCard(back as Texture);
    this.air();
    await this.setHost(host);
    this.arrange(back as Texture);
    this.openTo(0);
    if (!this.dead) this.frameId = requestAnimationFrame(this.tick);
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frameId);
    this.clear(this.scene);
    this.renderer.dispose();
  }

  private async load(src: string, colour = true) {
    const map = await this.loader.loadAsync(src);
    if (colour) map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    this.wake();
    return map;
  }
  private clear(root: Object3D) {
    root.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as Material[]) {
        const map = (m as MeshStandardMaterial).map;
        if (map && map !== this.backMap) map.dispose();
        m.dispose();
      }
    });
    root.clear();
  }
  private backMap?: Texture;
  private cloth!: Mesh;

  private light() {
    this.scene.add(new HemisphereLight("#d9d4ee", "#6a3020", 1.5));
    const lamp = new SpotLight("#ffebcf", 540, 0, 0.72, 0.75, 1.9);
    lamp.position.set(-4, 6, 13.5);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.camera.near = 6;
    lamp.shadow.camera.far = 26;
    lamp.shadow.radius = 2.2;
    lamp.shadow.bias = -0.0006;
    lamp.shadow.normalBias = 0.012;
    this.scene.add(lamp, lamp.target);
    for (const [x, y, power] of [[-7.6, 4.2, 9], [7.6, -2.6, 12], [-4.6, -4.6, 7]]) {
      const light = new PointLight("#ff9d4a", power, 9, 1.7);
      light.position.set(x, y, 1.5);
      this.scene.add(light);
      this.candles.push({ light, base: power, seed: x });
    }
  }
  private table(map: Texture) {
    const cloth = (this.cloth = new Mesh(new PlaneGeometry(19.4, 19.4 * (1152 / 2048)), new MeshStandardMaterial({ map, roughness: 0.95 })));
    cloth.position.set(-0.6, 0, -0.62);
    cloth.receiveShadow = true;
    this.scene.add(cloth);
  }

  /** The leather and the two blocks of pages, whose surface falls into the gutter. */
  private cover(leather: Texture, normal: Texture) {
    for (const map of [leather, normal]) {
      map.wrapS = map.wrapT = RepeatWrapping;
      map.repeat.set(0.42, 0.42);
    }
    const hide = new MeshStandardMaterial({ map: leather, normalMap: normal, normalScale: new Vector2(0.9, 0.9), roughness: 0.52, metalness: 0.05 });
    const gold = new MeshStandardMaterial({ map: papers.gilding(this.texts.title, MAJORS), transparent: true, metalness: 0.55, roughness: 0.35, emissive: "#6b4512", emissiveIntensity: 0.35 });
    const edges = new MeshStandardMaterial({ color: "#cfae74", roughness: 0.6, metalness: 0.15 });
    for (const [group, dir] of [[this.left, -1], [this.right, 1]] as const) {
      const w = PAGE.w + 0.34, h = PAGE.h + 0.56, r = 0.22;
      const shape = new Shape();
      shape.moveTo(0, -h / 2);
      shape.lineTo(dir * (w - r), -h / 2);
      shape.quadraticCurveTo(dir * w, -h / 2, dir * w, -h / 2 + r);
      shape.lineTo(dir * w, h / 2 - r);
      shape.quadraticCurveTo(dir * w, h / 2, dir * (w - r), h / 2);
      shape.lineTo(0, h / 2);
      shape.closePath();
      const board = new Mesh(new ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 8 }), hide);
      board.position.z = -BLOCK - 0.16;
      board.castShadow = board.receiveShadow = true;
      group.add(board);
      const block = new Mesh(new BoxGeometry(PAGE.w - 0.72, PAGE.h - 0.05, BLOCK), edges);
      block.position.set(dir * (PAGE.w / 2 + 0.33), 0, -BLOCK / 2 - 0.035);
      block.castShadow = block.receiveShadow = true;
      group.add(block);
    }
    const stamped = new Mesh(new PlaneGeometry(PAGE.w, PAGE.h), gold);
    stamped.rotation.y = Math.PI;
    stamped.position.set(-PAGE.w / 2 - 0.15, 0, -BLOCK - 0.225);
    stamped.name = "gilding";
    this.left.add(stamped);

    const page = (dir: number) => {
      const g = new PlaneGeometry(PAGE.w, PAGE.h, 48, 1);
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const t = (p.getX(i) * dir + PAGE.w / 2) / PAGE.w;
        p.setZ(i, t < 0.12 ? -0.2 * (1 - t / 0.12) ** 2.2 : -0.05 * Math.max(0, t - 0.93) * 14);
      }
      g.computeVertexNormals();
      const mesh = new Mesh(g, this.matt());
      mesh.position.x = (dir * PAGE.w) / 2;
      mesh.receiveShadow = true;
      return mesh;
    };
    this.titlePage = page(-1);
    this.stampPage = page(1);
    this.titlePage.material.map = papers.titlePage(this.paper, this.texts.title, this.texts.subtitle);
    this.left.add(this.titlePage);
    this.right.add(this.stampPage);
  }
  private matt(map: Texture | null = null, extra = {}) {
    return new MeshStandardMaterial({ map, roughness: 0.86, bumpMap: this.paperMap, bumpScale: 0.6, ...extra });
  }
  /** A loose paper: its corners lift a little, so the lamp draws a soft shadow under them. */
  private sheet(map: Texture, w: number, h: number, curl = 0.05, extra = {}) {
    const g = new PlaneGeometry(w, h, 14, 14);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) / w) * 2, v = (p.getY(i) / h) * 2;
      p.setZ(i, curl * (Math.abs(u * v) ** 2.4 + 0.35 * u * u * u * u));
    }
    g.computeVertexNormals();
    const mesh = new Mesh(g, this.matt(map, { alphaTest: 0.45, side: DoubleSide, ...extra }));
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  private put<T extends Object3D>(o: T, s: Spot) {
    o.position.set(s.x, s.y, s.z);
    o.rotation.z = s.turn;
    return o;
  }

  private buildCard(back: Texture) {
    this.backMap = back;
    const body = new PlaneGeometry(2.1, 3.94);
    const shiny = { alphaTest: 0.5, roughness: 0.78 };
    this.front = new Mesh(body, new MeshStandardMaterial({ ...shiny, side: FrontSide }));
    this.front.position.z = 0.012;
    const rear = new Mesh(body, new MeshStandardMaterial({ map: back, ...shiny }));
    rear.rotation.y = Math.PI;
    rear.position.z = -0.012;
    this.front.castShadow = rear.castShadow = true;
    this.arcana.add(this.front, rear);
    this.paintCard();
  }
  private paintCard() {
    if (!this.front) return;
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

  async setHost(host: Host) {
    this.clear(this.host);
    this.poses.clear();
    const moods = Object.keys(host.poses) as Mood[];
    const add = async (mood: Mood) => {
      const map = await this.load(host.poses[mood]);
      if (this.dead) return;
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
      this.host.add(mesh);
      this.poses.set(mood, mesh);
    };
    await add(moods[0]);
    this.setMood(moods[0]);
    void Promise.all(moods.slice(1).map(add)).then(() => this.setMood(this.mood));
  }
  private mood: Mood = "smile";
  setMood(mood: Mood) {
    this.wake();
    this.mood = mood;
    if (!this.poses.has(mood)) return;
    for (const [name, mesh] of this.poses) mesh.visible = name === mood;
  }

  /** Puts the loose papers where they belong in this layout. */
  private arrange(back: Texture) {
    const { layout: l, paper } = this;
    const photo = this.put(this.sheet(papers.photo(paper, this.salon, l.photo), l.photo.w, l.photo.h, 0.05), l.photo);
    const under = this.put(this.sheet(papers.card(paper, l.photo.w, l.photo.h, "#2c3a63", "#d9b36c"), l.photo.w, l.photo.h, 0.03), { ...l.photo, x: l.photo.x + 0.1, y: l.photo.y - 0.07, z: 0.03, turn: l.photo.turn - 0.09 });
    const scale = l.photo.w / 3.35;
    this.host.position.set(HOST_X * scale, -l.photo.h / 2 + 0.16, 0.34);
    this.host.scale.setScalar(scale);
    photo.add(this.host);
    const pins = [[-0.38, 0.49, 0.55, "#a5182f"]] as const;
    for (const [x, y, turn, colour] of pins) {
      const strip = this.sheet(papers.tape(colour), 0.95, 0.29, 0.01, { transparent: true, opacity: 0.94 });
      strip.position.set(x * l.photo.w, y * l.photo.h, 0.07);
      strip.rotation.z = turn;
      photo.add(strip);
    }
    const tag = this.put(new Group(), l.tag);
    tag.name = "tag";
    this.put(this.arcana, l.arcana);
    this.arcana.scale.setScalar(l.arcana.w / 2.1);
    this.ticketMesh = this.put(this.sheet(this.blankMap(), l.ticket.w, l.ticket.h, 0.05), l.ticket);
    this.papersLeft = [under, photo, tag, this.ticketMesh];
    this.left.add(...this.papersLeft, this.arcana);
    this.paintTicket();
    this.paintTag();

    const wide = this.kind === "wide";
    const note = this.put(this.sheet(papers.letter(paper, l.note), l.note.w, l.note.h, 0.07), l.note);
    const noteUnder = this.put(this.sheet(papers.card(paper, l.note.w * 0.97, l.note.h * 0.96, "#8c1d31", "#e9bd72"), l.note.w * 0.97, l.note.h * 0.96, 0.03), { ...l.note, x: l.note.x + 0.08, y: l.note.y - 0.08, z: l.note.z - 0.06, turn: l.note.turn + 0.045 });
    this.noteParts = [noteUnder, note];
    const strap = this.sheet(papers.tape("#c49a4c"), 1.15, 0.34, 0.01, { transparent: true, opacity: 0.94 });
    strap.position.set(wide ? 0.5 : -1.6, l.note.h / 2, 0.06);
    strap.rotation.z = -0.07;
    note.add(strap);
    (wide ? this.right : this.pile).add(...this.noteParts);
    this.right.add(this.stampsGroup);
    this.paintStamps(false);

    const strip = this.put(this.sheet(papers.film(this.frames, l.film, false), l.film.w, l.film.h, 0.04, { roughness: 0.55, bumpScale: 0 }), l.film);
    this.pile.add(strip);
    const lit = papers.film(this.frames, l.film, true);
    this.frameMeshes = this.frames.map((_, i) => {
      const at = frameAt(i, this.frames.length, l.film);
      const g = new PlaneGeometry(at.w, at.h);
      const uv = g.getAttribute("uv");
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (at.x + uv.getX(k) * at.w) / l.film.w, 1 - (at.y + (1 - uv.getY(k)) * at.h) / l.film.h);
      const mesh = new Mesh(g, new MeshStandardMaterial({ map: lit, transparent: true, opacity: 0, roughness: 0.5 }));
      mesh.position.set(at.x + at.w / 2 - l.film.w / 2, l.film.h / 2 - at.y - at.h / 2, 0.03);
      mesh.castShadow = true;
      mesh.visible = false;
      strip.add(mesh);
      return mesh;
    });

    this.cloth.scale.setScalar(wide ? 1.12 : 1.45);
    this.scatter(back, wide);
    const holder = (name: string, s: Spot, parent: Object3D, lift = 0.02) => {
      const o = this.put(new Object3D(), { ...s, z: s.z + lift });
      o.userData["size"] = s;
      parent.add(o);
      this.holders[name] = o;
    };
    holder("note", l.note, wide ? this.right : this.pile, 0.05);
    holder("sheet", l.sheet, this.right);
    holder("ticket", l.ticket, this.left);
    holder("caption", l.caption, this.left);
    holder("film", l.film, this.pile);
    for (const [name, a] of this.anchors) this.anchor(name, a.element);
    this.book.rotation.z = l.turn;
  }
  private papersLeft: Object3D[] = [];
  private noteParts: Object3D[] = [];
  private blankMap() {
    return papers.ticket(this.paper, "", this.layout.ticket, false);
  }

  /** Things left around and under the book. */
  private scatter(back: Texture, wide: boolean) {
    const put = (o: Mesh, x: number, y: number, z: number, turn: number) => {
      o.position.set(x, y, z);
      o.rotation.z = turn;
      this.pile.add(o);
    };
    const colours: [number, number, string, string, number, number, number, number][] = wide
      ? [[4.2, 3, "#25335c", "#c9a25e", -4.6, 3.35, -0.5, 0.2], [3.4, 4.4, "#efe3c8", "#a87a35", 5.3, 1.7, -0.5, -0.2], [4.4, 3, "#26345e", "#c9a25e", 4.6, -3.1, -0.48, 0.16], [3.2, 4.2, "#8c1d31", "#e9bd72", -5.1, -2.4, -0.5, -0.14]]
      : [[4.4, 3.2, "#25335c", "#c9a25e", -3.6, -4.9, -0.5, 0.2], [4.2, 3.2, "#efe3c8", "#a87a35", -1.4, -5.2, -0.46, -0.16], [3.6, 3, "#8c1d31", "#e9bd72", 4, -4.3, -0.5, 0.14]];
    for (const [w, h, tint, line, x, y, z, turn] of colours) put(this.sheet(papers.card(this.paper, w, h, tint, line), w, h, 0.05), x, y, z, turn);
    const cards: [number, number, number][] = wide ? [[6.15, -0.9, -0.5], [5.95, 0.5, -0.18]] : [[5.3, -4.4, -0.5], [1.5, -4.6, 0.2]];
    cards.forEach(([x, y, turn], i) => put(this.sheet(back, 1.55, 2.9, 0.02, { roughness: 0.45, bumpScale: 0 }), x, y, -0.42 + i * 0.03, turn));

    const stickers: [string, number, number, number, number, number][] = wide
      ? [["rose", 1.75, 5.85, -3.05, 0.3, -0.35], ["letter-stamped", 2.5, 6.1, 3.15, 0.08, -0.12], ["key-tilted", 1.1, 5.75, 0.15, 0.16, 0.25], ["seal-rose", 0.85, 1.28, 3.12, 0.3, 0.2], ["butterfly", 1.2, -5.55, 3.15, 0.34, 0.3]]
      : [["rose", 1.25, 0.05, -5.75, 0.36, -0.3], ["seal-rose", 0.62, -0.2, -2.62, 0.36, 0.2], ["letter-stamped", 2.1, 3.9, -4.3, 0.1, 0.1], ["butterfly", 0.9, 4.75, 3.0, 0.34, -0.25], ["key-tilted", 1, 1.6, -4.3, 0.14, 0.3]];
    for (const [file, w, x, y, z, turn] of stickers)
      void this.load(`images/diary/${file}.webp`).then((map) => {
        if (this.dead || !map.image) return;
        put(this.sheet(map, w, (w * map.image.height) / map.image.width, 0.05, { roughness: 0.5, bumpScale: 0 }), x, y, z, turn);
      });
  }

  /** Gold dust, a beam of light and the sparkle of the metals. */
  private air() {
    const n = 70, at = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) at.set([(Math.random() - 0.5) * 17, (Math.random() - 0.5) * 10, 0.6 + Math.random() * 3.5], i * 3);
    const map = papers.glint();
    const g = new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3));
    this.motes = new Points(g, new PointsMaterial({ map, size: 0.13, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }));
    this.scene.add(this.motes);
    const beam = new Mesh(new PlaneGeometry(15, 11), new MeshBasicMaterial({ map: papers.beam(), transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false }));
    beam.position.set(-0.5, 0.6, 3.2);
    beam.rotation.z = 0.18;
    beam.name = "beam";
    this.scene.add(beam);
    const spots = [[-2.25, 2.05, 0.9], [-0.35, 1.95, 1], [-5.35, 3.45, 0.5], [5.45, -3.55, 0.6], [-4.95, 1.2, 1]];
    for (const [x, y, z] of spots) {
      const mesh = new Mesh(new PlaneGeometry(0.75, 0.75), new MeshBasicMaterial({ map, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
      mesh.position.set(x, y, z);
      this.book.add(mesh);
      this.glints.push({ mesh, seed: x * 3 + y });
    }
  }

  private paintTicket() {
    if (!this.ticketMesh) return;
    this.ticketMesh.material.map?.dispose();
    this.ticketMesh.material.map = papers.ticket(this.paper, this.ticketState.text, this.layout.ticket, this.ticketState.enabled);
    this.ticketMesh.material.needsUpdate = true;
  }
  private hostName = "";
  private paintTag() {
    const tag = this.papersLeft.find((x) => x.name === "tag");
    if (!tag) return;
    this.clear(tag);
    if (this.hostName) tag.add(this.sheet(papers.label(this.paper, this.hostName, this.layout.tag), this.layout.tag.w, this.layout.tag.h, 0.03));
  }
  private paintStamps(arriving: boolean) {
    if (!this.stampPage) return;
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
    if (!this.stampPage) return;
    this.stampPage.material.map?.dispose();
    this.stampPage.material.map = papers.stampPage(this.paper, cards, this.layout.sheet, this.kind);
    this.stampPage.material.needsUpdate = true;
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
  setTicket(text: string, enabled: boolean, visible: boolean) {
    this.wake();
    if (text !== this.ticketState.text || enabled !== this.ticketState.enabled) {
      this.ticketState = { text, enabled };
      this.paintTicket();
    }
    const from = this.ticketMesh.position.z, x0 = this.ticketMesh.position.x;
    const to = this.layout.ticket;
    if (visible) this.ticketMesh.visible = true;
    void this.run(420, (t) => {
      const e = ease(t);
      this.ticketMesh.position.set(mix(x0, visible ? to.x : to.x - 7.5, e), to.y, mix(from, visible ? to.z : 1.2, e));
    }).then(() => (this.ticketMesh.visible = visible));
  }
  raise(on: boolean) {
    this.wake();
    this.raised = on;
  }
  shine(index: number) {
    this.wake();
    this.lit = index;
  }
  point(x: number, y: number) {
    this.pointer.tx = x;
    this.pointer.ty = y;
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
      const e = ease(t), arc = Math.sin(Math.PI * Math.min(1, e / (celebrate ? 1 : 1)) * (celebrate ? 0.5 : 1));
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
      this.burst();
      await this.run(1300, () => undefined);
      await this.run(800, (t) => {
        const e = ease(t);
        this.arcana.position.set(mix(x, home.x, e), home.y, mix(home.z + high, home.z, e));
        this.arcana.rotation.z = home.turn * e;
      });
    }
    this.arcana.rotation.y = 0;
  }
  private burst() {
    if (this.still) return;
    const n = 240, at = new Float32Array(n * 3), speed = new Float32Array(n * 3);
    const { x, y, z } = this.arcana.position;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 1.6 + Math.random() * 5;
      at.set([x, y, z - 0.1], i * 3);
      speed.set([Math.cos(a) * v, Math.sin(a) * v, (Math.random() - 0.3) * 1.5], i * 3);
    }
    const g = new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3));
    const points = new Points(g, new PointsMaterial({ map: papers.glint(), size: 0.3, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    this.book.add(points);
    this.sparks = { points, speed, born: performance.now() };
  }

  /** Opens the cover from closed to the double page. */
  async open() {
    await this.run(300, () => undefined);
    await this.run(2100, (t) => this.openTo(ease(t)));
    this.openTo(1);
  }
  private openTo(t: number) {
    this.closed = 1 - t;
    this.left.rotation.y = this.closed * Math.PI;
    this.left.position.z = Math.sin(this.closed * Math.PI * 0.5) * 1.5;
    this.frameView();
  }
  get opened() {
    return this.closed === 0;
  }

  private run(ms: number, step: (t: number) => void) {
    return new Promise<void>((done) => {
      if (this.still || this.dead) {
        step(1);
        this.wake();
        return done();
      }
      this.tweens.add({ start: performance.now(), ms, step, done });
    });
  }

  /** Fits the camera and, when the screen turns, lays the papers out again. */
  resize(w: number, h: number, kind: Kind) {
    this.wake();
    this.size = { w, h };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (kind !== this.kind) {
      this.kind = kind;
      this.layout = layoutFor(kind);
      if (this.stampPage) this.relay();
    }
    this.look(this.looking, true);
  }
  private relay() {
    this.host.removeFromParent();
    for (const o of [...this.papersLeft, ...this.noteParts]) {
      o.removeFromParent();
      this.clear(o);
    }
    this.clear(this.pile);
    this.clear(this.stampsGroup);
    this.stampMeshes.clear();
    this.arrange(this.backMap!);
    this.setCards(this.cards);
  }
  private looking: "card" | "stamps" = "card";
  look(at: "card" | "stamps", now = false) {
    this.wake();
    this.looking = at;
    const from = { ...this.view }, to = this.layout[at];
    const step = (t: number) => {
      const e = ease(t);
      for (const k of ["x", "y", "w", "h"] as const) this.view[k] = mix(from[k], to[k], e);
      this.frameView();
    };
    if (now) step(1);
    else void this.run(850, step);
  }
  private frameView() {
    const { x, y, w, h } = this.view;
    const half = Math.tan((FOV * Math.PI) / 360);
    const d = Math.max(h / (2 * half), w / (2 * half * this.camera.aspect)) * 1.02;
    const tx = mix(x, PAGE.w / 2 - 0.4, this.closed), lean = this.pointer;
    this.camera.position.set(tx + lean.x * 0.5, y - Math.sin(TILT) * d + lean.y * 0.35, Math.cos(TILT) * d);
    this.camera.lookAt(tx, y, 0);
    this.camera.updateMatrixWorld();
  }

  private awake = 0;
  /** Something on the table changed: draws it, and its shadow, for a moment. */
  private wake() {
    this.awake = performance.now() + 700;
  }
  private slow = 0;
  /** Gives up some sharpness on devices that cannot keep up. */
  private pace(ms: number) {
    this.slow = ms > 45 && ms < 400 ? this.slow + 1 : Math.max(0, this.slow - 1);
    const ratio = this.renderer.getPixelRatio();
    if (this.slow < 24 || ratio <= 1) return;
    this.slow = 0;
    this.renderer.setPixelRatio(Math.max(1, ratio * 0.75));
  }

  private readonly tick = (now: number) => {
    this.frameId = requestAnimationFrame(this.tick);
    const leaning = Math.abs(this.pointer.tx - this.pointer.x) + Math.abs(this.pointer.ty - this.pointer.y) > 0.004;
    const moving = this.tweens.size > 0 || now < this.awake;
    const busy = moving || leaning || !!this.sparks;
    // Candles alone do not need every frame; with reduced motion nothing changes by itself.
    if (document.hidden || (!busy && (this.still || now - this.last < 32))) return;
    // The lamp and the papers are still most of the time, and so are their shadows.
    this.renderer.shadowMap.needsUpdate = moving;
    this.pace(now - this.last);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (const tween of [...this.tweens]) {
      const t = Math.min(1, Math.max(0, (now - tween.start) / tween.ms));
      tween.step(t);
      if (t === 1) {
        this.tweens.delete(tween);
        tween.done();
      }
    }
    this.pointer.x += (this.pointer.tx - this.pointer.x) * Math.min(1, dt * 5);
    this.pointer.y += (this.pointer.ty - this.pointer.y) * Math.min(1, dt * 5);
    this.frameView();
    this.idle(now / 1000, dt);
    this.renderer.render(this.scene, this.camera);
    this.project();
  };
  private idle(s: number, dt: number) {
    const slow = this.still ? 0 : 1;
    for (const { light, base, seed } of this.candles) light.intensity = base * (this.kind === "wide" ? 1 : 0.3) * (1 + slow * 0.16 * Math.sin(s * 9 + seed) * Math.sin(s * 3.7 + seed * 2));
    for (const { mesh, seed } of this.glints) {
      const a = Math.max(0, Math.sin(s * 0.9 + seed)) ** 6;
      mesh.material.opacity = this.opened ? (slow ? a : 0.4) * 0.9 : 0;
      mesh.scale.setScalar(0.5 + a * 0.6);
    }
    this.motes.position.y = Math.sin(s * 0.12) * 0.5 * slow;
    this.motes.position.x = Math.sin(s * 0.09) * 0.6 * slow;
    if (this.ticketMesh.visible && !this.tweens.size) {
      const to = this.layout.ticket.z + (this.raised ? 0.22 : 0);
      this.ticketMesh.position.z += (to - this.ticketMesh.position.z) * Math.min(1, dt * 10);
    }
    this.frameMeshes.forEach((mesh, i) => {
      const to = i === this.lit ? 1 : 0;
      mesh.material.opacity += (to - mesh.material.opacity) * Math.min(1, dt * 9);
      mesh.position.z = 0.03 + mesh.material.opacity * 0.12;
      mesh.visible = mesh.material.opacity > 0.01;
    });
    if (this.sparks) {
      const { points, speed, born } = this.sparks, age = (performance.now() - born) / 1700;
      const p = points.geometry.getAttribute("position") as BufferAttribute, a = p.array as Float32Array;
      for (let i = 0; i < a.length; i++) {
        a[i] += speed[i] * dt;
        speed[i] *= 1 - dt * 1.9;
      }
      p.needsUpdate = true;
      points.material.opacity = Math.max(0, 1 - age);
      if (age >= 1) {
        points.removeFromParent();
        points.geometry.dispose();
        points.material.map?.dispose();
        points.material.dispose();
        this.sparks = undefined;
      }
    }
  }

  /** Ties an element of the page to a paper, so its text stays selectable, readable aloud and sharp. */
  anchor(name: string, element: HTMLElement) {
    const holder = this.holders[name];
    this.anchors.set(name, { element, holder });
    if (!holder) return;
    const s = holder.userData["size"] as Spot;
    element.style.width = `${s.w * PX}px`;
    element.style.height = `${s.h * PX}px`;
  }
  private readonly matrix = new Matrix4();
  private readonly flat = new Matrix4();
  private readonly screen = new Matrix4();
  private project() {
    const { w, h } = this.size;
    this.screen.set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1).multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse);
    for (const { element, holder } of this.anchors.values()) {
      if (!holder) continue;
      const s = holder.userData["size"] as Spot;
      holder.updateWorldMatrix(true, false);
      this.flat.makeScale(1 / PX, -1 / PX, 1).setPosition(-s.w / 2, s.h / 2, 0);
      this.matrix.copy(this.screen).multiply(holder.matrixWorld).multiply(this.flat);
      const e = this.matrix.elements;
      // Depth is dropped: the elements only need the perspective of the paper.
      e[2] = e[6] = e[14] = 0;
      e[10] = 1;
      e[8] = e[9] = e[11] = 0;
      element.style.transform = `matrix3d(${e.map((n) => +(n / e[15]).toFixed(7)).join()})`;
    }
  }
}
