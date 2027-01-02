import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, ExtrudeGeometry, FrontSide, Group, HalfFloatType,
  HemisphereLight, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OrthographicCamera, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, RepeatWrapping, Scene, Shape, ShadowMaterial, SpotLight, SRGBColorSpace, Texture,
  LoadingManager, TextureLoader, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { frameAt, Kind, PAGE, PX, Spot, spot, View } from "./measures";
import * as papers from "./papers";
import { CARD, cardBody } from "./stack";

const TILT = 0.17;
const FOV = 26;
const BLOCK = 0.3;
const MAJORS = 22;
/** More pixels than this cost much more than they show. */
const SHARP = 1.5;
/** How thick a single card is. */
const THICK = 0.042;
/** Milliseconds between two pictures of a table where only the candles move. */
const CANDLE = 80;
const SEAL = "images/diary/seal-rose.webp";
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** As a hand does it: the paper gathers speed and is laid down slowly. */
const glide = (t: number) => t * t * (3 - 2 * t);
/** How a leaf rolls: where its fold starts, how much it leans and how round it is. */
const ROLL = { lean: 0.07, radius: 0.62, start: PAGE.w / (1 - (0.07 * PAGE.h) / 2) };
/** Drawn as if it were a little nearer, over the papers that lie on the page, without moving it. */
const above = (by: number) => ({ polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -by * 52_000 });
export const out = (t: number) => 1 - (1 - t) ** 3;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
interface Tween { start: number; ms: number; step: (t: number) => void; done: () => void }
/** A butterfly of paper: how its wings lie, where it rests and whether it is in the air. */
interface Flyer { mesh: Paper; rest: Float32Array; at: Spot; landed: boolean; flying: boolean }
interface TabRow { group: Group; spots: readonly Spot[]; names: readonly string[]; active: number; up: boolean; paint: typeof papers.tab }
export type Paper = Mesh<PlaneGeometry, MeshStandardMaterial>;
/** A thing left on the table: file or size, place and turn. */
export type Sticker = [file: string, w: number, x: number, y: number, z: number, turn: number];
export type Loose = [w: number, h: number, tint: string, line: string, x: number, y: number, z: number, turn: number];

/**
 * The host's table with the open book: light, leather, pages, loose papers and the camera above them.
 * Each screen extends it with what lies on its pages; what those things mean is decided by the page.
 */
export abstract class TableScene {
  protected readonly renderer: WebGLRenderer;
  protected readonly scene = new Scene();
  protected readonly camera = new PerspectiveCamera(FOV, 1, 1, 60);
  protected readonly book = new Group();
  protected readonly left = new Group();
  protected readonly right = new Group();
  protected readonly pile = new Group();
  /** Counts the pictures asked for and the ones that came. */
  readonly arrivals = new LoadingManager();
  protected readonly loader = new TextureLoader(this.arrivals);
  protected readonly tweens = new Set<Tween>();
  private readonly anchors = new Map<string, { element: HTMLElement; holder: Object3D }>();
  private readonly holders: Record<string, Object3D> = {};
  private readonly candles: { light: PointLight; base: number; seed: number }[] = [];
  private readonly glints: { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; seed: number }[] = [];
  private readonly view: View = { x: 0, y: 0, w: 14, h: 8 };

  protected paper!: HTMLImageElement;
  protected backMap!: Texture;
  protected leftPage!: Mesh<BufferGeometry, MeshStandardMaterial>;
  protected rightPage!: Mesh<BufferGeometry, MeshStandardMaterial>;
  protected ticketMesh?: Paper;
  protected kind: Kind = "wide";
  protected dead = false;
  private paperMap!: Texture;
  private cloth!: Mesh;
  private frameMeshes: Mesh<PlaneGeometry, MeshStandardMaterial>[] = [];
  private motes!: Points<BufferGeometry, PointsMaterial>;
  private sparks?: { points: Points<BufferGeometry, PointsMaterial>; speed: Float32Array; born: number };
  private ticketSpot!: Spot;
  private ticketState = { text: "", enabled: false, visible: true };
  private readonly tabs = new Map<string, TabRow>();
  private raised = false;
  private lit = -1;
  private frameId = 0;
  private last = 0;
  private size = { w: 1, h: 1 };
  private closed = 1;
  private flyers: Flyer[] = [];
  /** Nothing is drawn while another view covers the table. */
  paused = false;

  constructor(
    canvas: HTMLCanvasElement,
    protected readonly title: string,
    protected readonly still: boolean,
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

  /** Loads the materials of the table and lights it, with the book still closed or without any book. */
  protected async prepare(book = true) {
    const [paper, map, leather, table, back] = await Promise.all([
      this.picture("images/book/paper.webp"),
      this.load("images/book/paper.webp", false),
      book ? Promise.all([this.load("images/book/leather.webp"), this.load("images/book/leather-normal.webp", false)]) : null,
      this.load("images/ritual/table.webp"),
      this.load("images/ui/card-back.webp"),
      papers.fonts(),
    ]);
    if (this.dead) return;
    this.paper = paper;
    this.paperMap = map;
    this.paperMap.wrapS = this.paperMap.wrapT = RepeatWrapping;
    this.backMap = back;
    this.light();
    this.table(table);
    if (leather) this.cover(...leather);
    else this.closed = 0;
    this.air();
  }
  /** Lays the papers of the screen for the current kind of layout. */
  protected abstract arrange(): void;
  protected abstract viewOf(): View;
  protected begin() {
    if (this.dead) return;
    this.arrange();
    if (!this.opened) this.openTo(0);
    this.frameId = requestAnimationFrame(this.tick);
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frameId);
    this.clear(this.scene);
    this.renderer.dispose();
  }

  /** A picture to be painted on a paper. */
  protected async picture(src: string) {
    this.arrivals.itemStart(src);
    try {
      return await papers.picture(src);
    } finally {
      this.arrivals.itemEnd(src);
    }
  }
  protected async load(src: string, colour = true) {
    const map = await this.loader.loadAsync(src);
    if (colour) map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    this.wake();
    return map;
  }

  protected clear(root: Object3D) {
    root.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as Material[]) {
        const map = (m as MeshStandardMaterial).map;
        if (map && map !== this.backMap) map.dispose();
        m.dispose();
      }
      if (o instanceof InstancedMesh) o.dispose();
    });
    root.clear();
  }

  private light() {
    this.scene.add(new HemisphereLight("#d9d4ee", "#6a3020", 1.5));
    const lamp = new SpotLight("#ffebcf", 540, 0, 0.72, 0.75, 1.9);
    lamp.position.set(-4, 6, 13.5);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.intensity = 0.62;
    lamp.shadow.camera.near = 6;
    lamp.shadow.camera.far = 26;
    lamp.shadow.radius = 4;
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
    const gold = new MeshStandardMaterial({ map: papers.gilding(this.title, MAJORS), transparent: true, metalness: 0.55, roughness: 0.35, emissive: "#6b4512", emissiveIntensity: 0.35 });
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
    this.leftPage = page(-1);
    this.rightPage = page(1);
    this.left.add(this.leftPage);
    this.right.add(this.rightPage);
  }

  private matt(map: Texture | null = null, extra = {}) {
    return new MeshStandardMaterial({ map, roughness: 0.86, bumpMap: this.paperMap, bumpScale: 0.6, ...extra });
  }

  /** A loose paper: its corners lift a little, so the lamp draws a soft shadow under them. */
  protected sheet(map: Texture, w: number, h: number, curl = 0.05, extra = {}): Paper {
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

  protected put<T extends Object3D>(o: T, s: Spot) {
    o.position.set(s.x, s.y, s.z);
    o.rotation.z = s.turn;
    return o;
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

  protected burst(from: Object3D) {
    if (this.still) return;
    const n = 240, at = new Float32Array(n * 3), speed = new Float32Array(n * 3);
    const { x, y, z } = from.position;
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
    if (!this.opened) {
      await this.run(2100, (t) => this.openTo(ease(t)));
      this.openTo(1);
    }
    for (const flyer of this.flyers) if (!flyer.landed) void this.flutter(flyer);
  }

  /** A butterfly arrives from outside the table; if it was already here, it goes for a turn and returns. */
  private async flutter(flyer: Flyer) {
    if (flyer.flying) return;
    flyer.flying = true;
    const { mesh, rest, at, landed } = flyer, p = mesh.geometry.getAttribute("position");
    const side = Math.sign(at.x) || 1, seed = at.x + at.y;
    const wings = (angle: number) => {
      for (let i = 0; i < p.count; i++) {
        const x = rest[i * 3];
        p.setX(i, x * Math.cos(angle));
        p.setZ(i, rest[i * 3 + 2] + Math.abs(x) * Math.sin(angle));
      }
      p.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    };
    mesh.visible = true;
    await this.run(landed ? 2600 : 2200, (t) => {
      // How far it still is from its place, from one to zero.
      const away = landed ? Math.sin(Math.PI * t) ** 1.5 : 1 - ease(t), sway = Math.sin(t * 11 + seed) * away;
      mesh.position.set(at.x + (side * (landed ? -1.6 : 3.6) * away) + sway * 0.5, at.y + 1.1 * away * Math.cos(t * 5) + sway * 0.25, at.z + 2.2 * away);
      mesh.rotation.z = at.turn + sway * 0.5;
      wings(Math.abs(Math.sin(t * 34)) * 1.15 * Math.min(1, away * 5));
    });
    flyer.landed = true;
    flyer.flying = false;
  }
  private near(x: number, y: number) {
    const reach = 44;
    return this.flyers.find(({ mesh, landed }) => {
      if (!landed) return false;
      const p = mesh.getWorldPosition(new Vector3()).project(this.camera);
      return Math.hypot(((p.x + 1) / 2) * this.size.w - x, ((1 - p.y) / 2) * this.size.h - y) < reach;
    });
  }
  /** True when there is something alive under the pointer. */
  over(x: number, y: number) {
    return !!this.near(x, y);
  }
  /** Touches the table: a butterfly under the finger takes flight. */
  poke(x: number, y: number) {
    const flyer = this.near(x, y);
    if (flyer) void this.flutter(flyer);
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

  protected run(ms: number, step: (t: number) => void) {
    return new Promise<void>((done) => {
      if (this.still || this.dead) {
        step(1);
        this.wake();
        return done();
      }
      this.tweens.add({ start: performance.now(), ms, step, done });
    });
  }

  /** A strip of film with one picture for each choice; the chosen one gets its colours back. */
  protected addFilm(frames: readonly papers.Frame[], slots: number, at: Spot) {
    const strip = this.put(this.sheet(papers.film(frames, slots, at, false), at.w, at.h, 0.04, { roughness: 0.55, bumpScale: 0 }), at);
    this.pile.add(strip);
    const lit = papers.film(frames, slots, at, true);
    this.frameMeshes = frames.map((_, i) => {
      const f = frameAt(i, slots, at);
      const g = new PlaneGeometry(f.w, f.h);
      const uv = g.getAttribute("uv");
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (f.x + uv.getX(k) * f.w) / at.w, 1 - (f.y + (1 - uv.getY(k)) * f.h) / at.h);
      const mesh = new Mesh(g, new MeshStandardMaterial({ map: lit, transparent: true, opacity: 0, roughness: 0.5 }));
      mesh.position.set(f.x + f.w / 2 - at.w / 2, at.h / 2 - f.y - f.h / 2, 0.03);
      mesh.castShadow = true;
      mesh.visible = false;
      strip.add(mesh);
      return mesh;
    });
    return strip;
  }
  shine(index: number) {
    this.wake();
    this.lit = index;
  }

  /** Where the ticket goes when it leaves the table. */
  protected readonly ticketAway: { x: number; y: number } = { x: -7.5, y: 0 };
  /** The red ticket that works as the main button of the page. */
  protected addTicket(at: Spot) {
    this.ticketSpot = at;
    this.ticketMesh = this.put(this.sheet(papers.ticket(this.paper, this.ticketState.text, at, this.ticketState.enabled), at.w, at.h, 0.05), at);
    this.ticketMesh.visible = this.ticketState.visible;
    this.left.add(this.ticketMesh);
    return this.ticketMesh;
  }
  setTicket(text: string, enabled: boolean, visible: boolean) {
    this.wake();
    const mesh = this.ticketMesh;
    if (!mesh) return;
    if (text !== this.ticketState.text || enabled !== this.ticketState.enabled) {
      this.ticketState = { text, enabled, visible };
      mesh.material.map?.dispose();
      mesh.material.map = papers.ticket(this.paper, text, this.ticketSpot, enabled);
    }
    this.ticketState.visible = visible;
    const { x: x0, y: y0, z: from } = mesh.position, away = this.ticketAway;
    const to = this.ticketSpot;
    if (visible) mesh.visible = true;
    void this.run(420, (t) => {
      const e = ease(t);
      mesh.position.set(mix(x0, visible ? to.x : to.x + away.x, e), mix(y0, visible ? to.y : to.y + away.y, e), mix(from, visible ? to.z : 1.2, e));
    }).then(() => (mesh.visible = this.ticketState.visible));
  }
  raise(on: boolean) {
    this.wake();
    this.raised = on;
  }

  /** Dividers that stick out of a paper: to its side or, on narrow screens, above it. */
  protected layTabs(spots: readonly Spot[], parent: Object3D, name = "side", up = this.kind !== "wide", paint = papers.tab) {
    const row = this.tabRow(name);
    Object.assign(row, { spots, up, paint });
    parent.add(row.group);
    this.paintTabs(row);
  }
  private tabRow(name: string) {
    const row = this.tabs.get(name) ?? { group: new Group(), spots: [], names: [], active: 0, up: false, paint: papers.tab };
    this.tabs.set(name, row);
    return row;
  }
  private paintTabs({ group, spots, names, active, up, paint }: TabRow) {
    this.clear(group);
    names.forEach((name, i) => {
      const at = spots[i], out = i === active ? 0.08 : 0;
      if (at) group.add(this.put(this.sheet(paint(this.paper, name, at, i === active), at.w, at.h, 0.01), { ...at, x: at.x + (up ? 0 : out), y: at.y + (up ? out : 0) }));
    });
  }
  setTabs(names: readonly string[], active: number, row = "side") {
    const tabs = this.tabRow(row);
    Object.assign(tabs, { names, active });
    this.paintTabs(tabs);
    this.wake();
  }

  /** A card with its back, ready to be turned. */
  protected playingCard() {
    const body = new PlaneGeometry(2.1, 3.94);
    const matt = { alphaTest: 0.5, roughness: 0.78 };
    const front = new Mesh(body, new MeshStandardMaterial({ ...matt, side: FrontSide }));
    front.position.z = THICK / 2;
    const rear = new Mesh(body, new MeshStandardMaterial({ map: this.backMap, ...matt, shadowSide: DoubleSide }));
    rear.rotation.y = Math.PI;
    rear.position.z = -THICK / 2;
    rear.castShadow = true;
    // The pasteboard between both faces, seen when the card is on its side; the frame is narrower at both ends.
    const core = new Mesh(cardBody(CARD.w * 0.975, CARD.h * 0.87, THICK * 0.96), new MeshStandardMaterial({ color: "#f0dcb2", emissive: "#4a3318", roughness: 0.8 }));
    core.position.z = -THICK * 0.48;
    return { group: new Group().add(front, core, rear), front };
  }

  /** An envelope addressed by hand, with its wax seal. */
  protected closedEnvelope(at: Spot, to: string) {
    const cover = this.put(this.sheet(papers.envelope(this.paper, at, to), at.w, at.h, 0.05), at);
    const seal = new Group();
    seal.position.set(0, -at.h * 0.06, 0.1);
    cover.add(seal);
    void this.load(SEAL).then((map) => {
      if (this.dead || !cover.parent) return map.dispose();
      seal.add(this.sheet(map, 1.15, (1.15 * map.image.height) / map.image.width, 0.03, { roughness: 0.4, bumpScale: 0 }));
      this.wake();
    });
    return { cover, seal };
  }

  /** Things left around and under the book. */
  protected scatter(loose: readonly Loose[], cards: readonly [number, number, number][], stickers: readonly Sticker[]) {
    const put = (o: Mesh, x: number, y: number, z: number, turn: number) => {
      o.position.set(x, y, z);
      o.rotation.z = turn;
      this.pile.add(o);
    };
    for (const [w, h, tint, line, x, y, z, turn] of loose) put(this.sheet(papers.card(this.paper, w, h, tint, line), w, h, 0.05), x, y, z, turn);
    cards.forEach(([x, y, turn], i) => put(this.sheet(this.backMap, 1.55, 2.9, 0.02, { roughness: 0.45, bumpScale: 0 }), x, y, -0.42 + i * 0.03, turn));
    const laid = this.pile;
    for (const [file, w, x, y, z, turn] of stickers) {
      const place = new Group();
      laid.add(place);
      void this.load(`images/diary/${file}.webp`).then((map) => {
        // The screen may have turned, and this pile with it, while the picture was loading.
        if (this.dead || !place.parent) return map.dispose();
        const mesh = this.sheet(map, w, (w * map.image.height) / map.image.width, 0.05, { roughness: 0.5, bumpScale: 0 });
        mesh.position.set(x, y, z);
        mesh.rotation.z = turn;
        place.add(mesh);
        if (!file.startsWith("butterfly")) return;
        // It only lands once the cover has passed.
        const flyer: Flyer = { mesh, rest: Float32Array.from(mesh.geometry.getAttribute("position").array), at: spot(x, y, w, w, turn, z), landed: false, flying: false };
        mesh.visible = false;
        this.flyers.push(flyer);
        if (this.opened && this.frameId) void this.flutter(flyer);
      });
    }
  }

  /** Fits the camera and, when the screen turns, lays the papers out again. */
  resize(w: number, h: number, kind: Kind) {
    this.wake();
    this.size = { w, h };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, SHARP));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const turned = kind !== this.kind;
    this.kind = kind;
    if (this.cloth) this.cloth.scale.setScalar(kind === "wide" ? 1.12 : 1.45);
    if (turned && this.frameId) this.relay();
    this.move(true);
  }
  protected relay() {
    this.clear(this.pile);
    this.flyers = [];
    this.arrange();
  }
  /** Takes the camera to what the screen is showing now. */
  protected move(now = false) {
    this.wake();
    const from = { ...this.view }, to = this.viewOf();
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
    const tx = mix(x, PAGE.w / 2 - 0.4, this.closed);
    this.camera.position.set(tx, y - Math.sin(TILT) * d, Math.cos(TILT) * d);
    this.camera.lookAt(tx, y, 0);
    this.camera.updateMatrixWorld();
  }

  /** Length on the table of one pixel of the screen. */
  get pixel() {
    return (Math.max(this.view.h, this.view.w / this.camera.aspect) * 1.02) / this.size.h;
  }

  private awake = 0;
  /** Something on the table changed: draws it, and its shadow, for a moment. */
  protected wake() {
    this.awake = performance.now() + 700;
  }
  private seen: (() => void)[] = [];
  /** Draws the table again after it was covered. */
  refresh() {
    this.wake();
  }
  /** Ends once what changed is on the screen, which can take a while on slow devices. */
  protected painted() {
    this.wake();
    return new Promise<void>((done) => this.seen.push(done));
  }
  private slow = 0;
  /** The picture before this one was also part of a movement. */
  private hurried = false;
  /** Gives up some sharpness on devices that cannot keep up. */
  private pace(ms: number) {
    this.slow = ms > 30 && ms < 400 ? this.slow + 1 : Math.max(0, this.slow - 1);
    const ratio = this.renderer.getPixelRatio();
    if (this.slow < 16 || ratio <= 0.8) return;
    this.slow = 0;
    this.renderer.setPixelRatio(Math.max(0.8, ratio * 0.8));
  }

  private readonly tick = (now: number) => {
    this.frameId = requestAnimationFrame(this.tick);
    const moving = this.tweens.size > 0 || now < this.awake;
    const busy = moving || !!this.sparks;
    // Under the menu nothing is seen. Candles alone do not need every frame; with reduced motion nothing changes by itself.
    if (this.paused || document.hidden || document.querySelector("dialog:modal") || (!busy && (this.still || now - this.last < CANDLE))) return;
    // The lamp and the papers are still most of the time, and so are their shadows.
    this.renderer.shadowMap.needsUpdate = moving;
    if (busy && this.hurried) this.pace(now - this.last);
    this.hurried = busy;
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
    this.frameView();
    this.idle(now / 1000, dt);
    this.renderer.render(this.scene, this.camera);
    this.project();
    for (const done of this.seen.splice(0)) done();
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
    if (this.ticketMesh?.visible && !this.tweens.size) {
      const to = this.ticketSpot.z + (this.raised ? 0.22 : 0);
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

  /** Names a place where an element of the page can lie. */
  protected holder(name: string, s: Spot, parent: Object3D, lift = 0.02) {
    const o = this.put(new Object3D(), { ...s, z: s.z + lift });
    o.userData["size"] = s;
    this.holders[name]?.removeFromParent();
    this.holders[name] = o;
    parent.add(o);
    const known = this.anchors.get(name);
    if (known) this.anchor(name, known.element);
    return o;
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

  /**
   * Turns one leaf of the book, which peels off from its lower corner and rolls close to the other pages.
   * Its front is a photograph of the page as it was and its back one of the page that is coming, so
   * nothing has to change when it lands. `swap` puts the new papers on a page.
   */
  protected async turnLeaf(forward: boolean, swap: (side: "left" | "right") => void) {
    const from = forward ? "right" : "left", to = forward ? "left" : "right", dir = forward ? 1 : -1;
    if (this.still || this.dead) {
      swap(from);
      swap(to);
      return this.wake();
    }
    const old = this.photograph(from), covered = this.photograph(to);
    swap(from);
    swap(to);
    const coming = this.photograph(to);

    // The page that was there stays in sight, under the leaf, until the leaf lies on it.
    const flat = new PlaneGeometry(PAGE.w, PAGE.h);
    const cover = new Group().add(
      new Mesh(flat, new MeshBasicMaterial({ map: covered.texture, ...above(0.5) })),
      new Mesh(flat, new ShadowMaterial({ opacity: 0.4, ...above(0.52) })),
    );
    cover.children[1].receiveShadow = true;
    cover.position.set((-dir * PAGE.w) / 2, 0, 0.02);

    const front = new PlaneGeometry(PAGE.w, PAGE.h, 56, 24), back = front.clone();
    const at = front.getAttribute("position") as BufferAttribute, count = at.count;
    const shade = new BufferAttribute(new Float32Array(count * 3).fill(1), 3);
    for (const g of [front, back]) {
      g.setAttribute("position", at);
      g.setAttribute("color", shade);
    }
    // How far each point is from the spine, and its height on the page.
    const far = Float32Array.from({ length: count }, (_, i) => at.getX(i) + PAGE.w / 2), high = Float32Array.from({ length: count }, (_, i) => at.getY(i));
    for (let i = 0; i < count; i++) {
      const k = far[i] / PAGE.w;
      front.getAttribute("uv").setX(i, forward ? k : 1 - k);
      back.getAttribute("uv").setX(i, forward ? 1 - k : k);
    }
    const face = (map: Texture, outer: boolean) => new MeshBasicMaterial({ map, side: outer === forward ? FrontSide : BackSide, vertexColors: true, ...above(0.6) });
    const leaf = new Group().add(new Mesh(front, face(old.texture, true)), new Mesh(back, face(coming.texture, false)));
    leaf.children[1].castShadow = true;
    // Its place changes at every step, so the bounds of the flat plane would be wrong.
    for (const mesh of leaf.children) mesh.frustumCulled = false;
    const pose = (t: number) => {
      // The fold is a line that leaves the outer edge and ends on the spine, leaning less and less.
      const fold = ROLL.start * (1 - t), lean = fold * ROLL.lean, long = Math.hypot(1, lean), nx = 1 / long, ny = -lean / long;
      const radius = ROLL.radius * Math.min(1, fold / 2.6);
      for (let i = 0; i < count; i++) {
        const past = (far[i] - fold - lean * high[i]) * nx;
        let x = far[i], y = high[i], z = 0, light = 1;
        if (past > 0) {
          const angle = radius ? Math.min(Math.PI, past / radius) : Math.PI;
          const along = radius * Math.sin(angle) - Math.max(0, past - Math.PI * radius);
          x += (along - past) * nx;
          y += (along - past) * ny;
          z = radius * (1 - Math.cos(angle));
          light = 1 - 0.34 * Math.sin(angle) ** 2 * Math.min(1, radius / 0.3);
        }
        at.setXYZ(i, dir * x, y, 0.03 + z);
        shade.setXYZ(i, light, light, light);
      }
      at.needsUpdate = shade.needsUpdate = true;
    };
    pose(0);
    this.book.add(cover, leaf);
    await this.run(1250, (t) => pose(glide(t)));
    for (const thing of [cover, leaf]) {
      thing.removeFromParent();
      for (const mesh of thing.children as Mesh[]) {
        mesh.geometry.dispose();
        (mesh.material as Material).dispose();
      }
    }
    for (const photo of [old, covered, coming]) photo.dispose();
    this.wake();
  }
  private photograph(side: "left" | "right") {
    const target = new WebGLRenderTarget(1040, 1360, { type: HalfFloatType, samples: 4 });
    const eye = new OrthographicCamera(-PAGE.w / 2, PAGE.w / 2, PAGE.h / 2, -PAGE.h / 2, 0.1, 20);
    const turn = this.book.rotation.z;
    this.book.rotation.z = 0;
    eye.position.set((side === "left" ? -1 : 1) * (PAGE.w / 2), 0, 8);
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, eye);
    this.renderer.setRenderTarget(null);
    this.book.rotation.z = turn;
    return target;
  }
}
