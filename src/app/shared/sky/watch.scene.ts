import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide,
  ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Material, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  Object3D, Path, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Points, PointsMaterial, RepeatWrapping, RingGeometry, Scene, Shape, SpotLight, Sprite,
  SpriteMaterial, SRGBColorSpace, Texture, TextureLoader, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { artOf } from "../cards/card-art";
import { PLANET_STROKES } from "./glyphs";
import { Thread } from "./threads";
import * as prints from "./watch.prints";
import { Link, linksFrom } from "./zodiac";

/** Radii of the watch, from the rim to the heart. */
const RIM = 3.05, BEZEL = 2.95, WELL = 2.16, HEART = 1.36;
const LEAN = { x: -0.6, y: -0.24 };
const HEART_UP = new Vector3(-0.42, 0.3, 0.92);
const COIN = 0.7;
/** Long enough, in milliseconds, for everything to have arrived. */
const SETTLED = 60_000;
/** Where the medal that is being told stands, before everything else, and how much it grows. */
const STAGE = { y: 0.55, z: 4.2, size: 1.9 };
const DUST = 170;
/** Before the dark and behind the medal that is told: there stand the medals that it touches. */
const CALLED = STAGE.z - 0.8;
/** Before the heart of the watch: there the threads of the whole sky cross. */
const WOVEN = 1.9;
/** When, in milliseconds after a medal is chosen, its threads leave, how far apart and how long they take. */
const RUN = { wait: 420, apart: 150, ms: 750 };
/** The same for the figure of the whole sky, after the watch opened. */
const WEAVE = { wait: 2900, apart: 130, ms: 1100 };
/** The part of each illustration seen in its medal: centre from the left, height from the bottom, and width. */
const LOOK: Record<string, [x: number, y: number, w: number]> = {
  "major-19": [0.5, 0.66, 0.84], "major-02": [0.52, 0.72, 0.7], "major-01": [0.5, 0.67, 0.66], "major-03": [0.55, 0.76, 0.66], "major-16": [0.56, 0.66, 0.8],
  "major-10": [0.5, 0.52, 0.94], "major-21": [0.5, 0.64, 0.8], "major-00": [0.55, 0.6, 0.7], "major-12": [0.43, 0.38, 0.62], "major-20": [0.54, 0.7, 0.86],
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const spring = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const rad = (deg: number) => (deg * Math.PI) / 180;

export interface Body { key: string; real: number; angle: number }
interface Seat { x: number; y: number }
interface Coin { key: string; group: Group; seat: Vector3; halo: Sprite; face: MeshStandardMaterial; front: number; /** How much it came out of the dark, called by a thread. */ near: number; born: number }
interface Plan { w: number; h: number; watch: number; y: number; coin: number; seats: Seat[] }
/** Seats around the watch, against the clock from the right, so the order of the sky is kept. */
const mirrored = (right: Seat[]) => [...right, ...[...right].reverse().map(({ x, y }) => ({ x: -x, y }))];
const WIDE: Plan = { w: 15, h: 8.7, watch: 1.12, y: 0.1, coin: 1, seats: mirrored([{ x: 4.2, y: -3.1 }, { x: 5.9, y: -1.75 }, { x: 6.7, y: 0.05 }, { x: 5.9, y: 1.85 }, { x: 4.2, y: 3.2 }]) };
const TALL: Plan = { w: 6.9, h: 10.4, watch: 0.74, y: 0.35, coin: 0.72, seats: mirrored([{ x: 1.02, y: -3.35 }, { x: 2.6, y: -2.4 }, { x: 2.86, y: 1.3 }, { x: 2.3, y: 3.1 }, { x: 0.8, y: 4.5 }]) };
/** With little room there is only the watch itself. */
const CLOSE: Plan = { w: 8.4, h: 7.4, watch: 1, y: -0.2, coin: 1, seats: [] };
const NARROW = 600;
/** Pixels kept between a medal, its words and the side of the screen. */
const EDGE = 26;
/** How much wider than its plan the circle of medals may open on a large screen. */
const WIDEST = 1.14;

/** A pocket watch that shows a birth chart: signs on the rim, planets in the heart and in medals around it. */
export class WatchScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(24, 1, 1, 80);
  private readonly watch = new Group();
  /** Everything that turns with the zodiac. */
  private readonly rim = new Group();
  private readonly heart = new Group();
  private readonly hands = { sun: new Group(), moon: new Group() };
  private readonly gears: { mesh: Object3D; speed: number }[] = [];
  private readonly orbit = new Group();
  private readonly words: Mesh[] = [];
  private readonly twinkles: { sprite: Sprite; seed: number }[] = [];
  private readonly loader = new TextureLoader();
  private readonly shards: Mesh[] = [];
  private dust?: Points;
  private coins: Coin[] = [];
  /** The marks of the planets on the rim. */
  private pins?: Group;
  private bodies: readonly Body[] = [];
  private gold!: MeshStandardMaterial;
  private face!: MeshPhysicalMaterial;
  private halo!: Texture;
  private star!: Texture;
  private plan = WIDE;
  private size = { w: 1, h: 1 };
  private spread = 1;
  private unit = 1;
  private start = 0;
  /** When the sky was found; null while it is still being looked for. */
  private opened: number | null = null;
  private lit = "";
  private links: readonly Link[] = [];
  /** The threads of the whole sky, and those of the medal that is told. */
  private figure: Thread[] = [];
  private calls: { key: string; thread: Thread; light: number }[] = [];
  private called = 0;
  /** The piece of the rim with the sign of the planet that is told. */
  private sign?: Mesh<RingGeometry, MeshBasicMaterial>;
  private gleam = 0;
  /** What darkens everything behind the medal that is being told. */
  private readonly dark = new Mesh(new PlaneGeometry(80, 60), new MeshBasicMaterial({ color: "#0b0306", transparent: true, depthWrite: false }));
  private frame = 0;
  private last = 0;
  private dead = false;
  private awake = false;
  private resting = false;
  private readonly pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private tags: { key: string; element: HTMLElement; half: number }[] = [];

  constructor(canvas: HTMLCanvasElement, private readonly still: boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.dark.position.z = STAGE.z - 1.2;
    this.dark.visible = false;
    this.scene.add(this.watch, this.orbit, this.dark);
  }

  async build(words: readonly string[]) {
    const [leather, normal] = await Promise.all([this.load("images/book/leather.webp"), this.load("images/book/leather-normal.webp", false), document.fonts.load("700 40px Cinzel")]);
    if (this.dead) return;
    this.halo = prints.glow(false);
    this.star = prints.glow(true);
    this.light();
    this.gold = new MeshStandardMaterial({ color: "#c9a45c", metalness: 0.85, roughness: 0.45, emissive: "#4a3312", emissiveIntensity: 0.12 });
    this.caseOf(leather, normal);
    this.wellOf();
    this.heartOf();
    this.chain();
    this.around(words);
    this.awake = true;
    this.rest(this.resting);
  }
  /** Out of sight the watch stops, to spare the battery. */
  rest(resting: boolean) {
    this.resting = resting;
    cancelAnimationFrame(this.frame);
    if (this.awake && !resting && !this.dead) this.frame = requestAnimationFrame(this.tick);
  }
  private async load(src: string, colour = true) {
    const map = await this.loader.loadAsync(src);
    if (colour) map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.clear(this.scene);
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
  private clear(root: Object3D) {
    root.traverse((o) => {
      const { geometry, material } = o as Mesh;
      geometry?.dispose();
      for (const m of [material ?? []].flat() as Material[]) {
        for (const map of Object.values(m)) if (map instanceof Texture) map.dispose();
        m.dispose();
      }
    });
    root.clear();
  }

  /** A dark room with a few coloured windows: that is what the metal reflects. */
  private light() {
    const room = new Scene();
    room.add(new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: "#16100d", side: BackSide })));
    const window = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
      const pane = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }));
      pane.position.set(x, y, z);
      pane.lookAt(0, 0, 0);
      room.add(pane);
    };
    window("#ffe0ae", 9, 9, 5, -7, 13, 9);
    window("#ffb3a0", 2.6, 3, 14, 15, 5, 7);
    window("#ffae58", 7, 14, 2.5, 3, -11, 12);
    window("#c4283f", 1.8, 3, 9, -15, -2, 8);
    window("#ffffff", 12, 1.6, 7, 3, 12, 13);
    const maker = new PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(room, 0.03).texture;
    maker.dispose();
    this.clear(room);
    const lamp = new SpotLight("#ffe4b8", 620, 0, 0.5, 0.8, 2);
    lamp.position.set(-5, 8, 12);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.radius = 4;
    lamp.shadow.bias = -0.0008;
    lamp.shadow.normalBias = 0.02;
    lamp.shadow.camera.near = 6;
    lamp.shadow.camera.far = 26;
    this.scene.add(lamp);
    for (const [color, power, x, y, z] of [["#ff9d3a", 60, 0, -5, 2.5], ["#c4283f", 18, 5, 3, 3]] as const) {
      const light = new PointLight(color, power, 16, 1.9);
      light.position.set(x, y, z);
      this.scene.add(light);
    }
  }
  /** Turns a lathe or a cylinder so its axis looks at the person. */
  private facing<T extends BufferGeometry>(g: T) {
    g.rotateX(Math.PI / 2);
    return g;
  }
  private add(parent: Object3D, g: BufferGeometry, m: Material, z = 0) {
    const mesh = new Mesh(g, m);
    mesh.position.z = z;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private caseOf(leather: Texture, normal: Texture) {
    for (const map of [leather, normal]) {
      map.wrapS = map.wrapT = RepeatWrapping;
      map.repeat.set(9, 0.5);
    }
    const steel = new MeshStandardMaterial({ color: "#4a2430", metalness: 0.95, roughness: 0.32 });
    const hide = new MeshStandardMaterial({ color: "#3d0a16", map: leather, normalMap: normal, normalScale: new Vector2(1.3, 1.3), roughness: 0.62, metalness: 0.15 });
    const turn = (points: [number, number][]) => this.facing(new LatheGeometry(points.map(([r, z]) => new Vector2(r, z)), 128));
    this.add(this.watch, turn([[0, -0.74], [2.6, -0.74], [2.88, -0.66], [RIM + 0.02, -0.46], [RIM + 0.06, -0.3], [RIM + 0.02, -0.14]]), hide);
    this.add(this.watch, turn([[RIM + 0.02, -0.14], [RIM + 0.05, -0.08], [RIM + 0.03, 0.02], [BEZEL + 0.04, 0.14], [BEZEL - 0.02, 0.17]]), steel);
    this.add(this.watch, turn([[WELL + 0.02, 0.17], [WELL - 0.03, 0.1], [WELL - 0.05, -0.5]]), steel);
    this.add(this.watch, this.facing(new TorusGeometry(WELL, 0.035, 12, 128)).rotateX(-Math.PI / 2), this.gold, 0.18);
    this.add(this.watch, new TorusGeometry(RIM + 0.03, 0.03, 10, 128), this.gold, -0.13);
    const engraved = prints.zodiac(WELL, BEZEL, false);
    const face = new MeshStandardMaterial({
      map: prints.zodiac(WELL, BEZEL, true), emissiveMap: engraved, bumpMap: engraved, bumpScale: 2.4, emissive: "#e9bd72", emissiveIntensity: 0.18, metalness: 0.6, roughness: 0.5,
    });
    this.add(this.rim, new RingGeometry(WELL, BEZEL, 128, 1), face, 0.172);
    this.watch.add(this.rim);
    // Over everything, so that the sign is seen shining through the dark.
    this.sign = new Mesh(new RingGeometry(WELL, BEZEL, 24, 1, 0, Math.PI / 6), new MeshBasicMaterial({ map: engraved, color: new Color("#ffcf80").multiplyScalar(1.5), transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false, opacity: 0 }));
    this.sign.position.z = 0.18;
    this.rim.add(this.sign);
    // The serrated edge that the fingers hold.
    const teeth = 200, edge = new InstancedMesh(new CylinderGeometry(0.03, 0.03, 0.2, 6).rotateX(Math.PI / 2), steel, teeth), notch = new Object3D();
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      notch.position.set(Math.cos(a) * (RIM + 0.055), Math.sin(a) * (RIM + 0.055), -0.02);
      notch.updateMatrix();
      edge.setMatrixAt(i, notch.matrix);
    }
    this.watch.add(edge);
    // The crown and its loop.
    const neck = new Group();
    this.add(neck, new CylinderGeometry(0.2, 0.3, 0.42, 24), steel).position.y = 0.12;
    this.add(neck, new CylinderGeometry(0.235, 0.235, 0.09, 24), this.gold).position.y = 0.3;
    const loop = this.add(neck, new TorusGeometry(0.36, 0.085, 16, 48), steel);
    loop.position.y = 0.66;
    loop.rotation.y = 0.5;
    neck.position.set(Math.cos(rad(62)) * RIM, Math.sin(rad(62)) * RIM, -0.24);
    neck.rotation.z = rad(62 - 90);
    this.watch.add(neck);
  }
  private wellOf() {
    const floor = this.add(this.watch, new CircleGeometry(WELL, 96), new MeshStandardMaterial({ map: prints.well(WELL), roughness: 0.6, metalness: 0.3 }), -0.5);
    floor.castShadow = false;
    const brass = new MeshStandardMaterial({ color: "#a87a35", metalness: 1, roughness: 0.38 });
    for (const [r, teeth, x, y, z, speed] of [[0.78, 26, 0.95, -0.72, -0.4, 0.22], [0.52, 18, -0.62, -1.32, -0.34, -0.32], [0.42, 15, 1.52, 0.45, -0.3, -0.42], [0.62, 22, -1.12, 0.75, -0.42, 0.28], [0.3, 12, 0.28, -1.62, -0.24, 0.6]]) {
      const gear = this.add(this.watch, this.gear(r, teeth), brass, z);
      gear.position.x = x;
      gear.position.y = y;
      this.gears.push({ mesh: gear, speed });
    }
    const lattice = this.add(this.watch, new CircleGeometry(WELL - 0.05, 96), new MeshStandardMaterial({ map: prints.lattice(WELL - 0.05), transparent: true, alphaTest: 0.12, metalness: 0.8, roughness: 0.3, emissive: "#8a5a1c", emissiveIntensity: 0.15 }), -0.08);
    lattice.receiveShadow = false;
    lattice.castShadow = false;
    this.gears.push({ mesh: lattice, speed: -0.03 });
  }
  private gear(r: number, teeth: number) {
    const shape = new Shape();
    for (let i = 0; i < teeth; i++)
      for (const [t, k] of [[0, 0.88], [0.25, 0.88], [0.34, 1], [0.66, 1], [0.75, 0.88]]) {
        const a = ((i + t) / teeth) * Math.PI * 2;
        shape[i || t ? "lineTo" : "moveTo"](Math.cos(a) * r * k, Math.sin(a) * r * k);
      }
    shape.closePath();
    const spokes = 5;
    for (let i = 0; i < spokes; i++) {
      const hole = new Path(), a0 = ((i + 0.13) / spokes) * Math.PI * 2, a1 = ((i + 0.87) / spokes) * Math.PI * 2;
      hole.absarc(0, 0, r * 0.7, a0, a1, false);
      hole.absarc(0, 0, r * 0.28, a1, a0, true);
      hole.closePath();
      shape.holes.push(hole);
    }
    return new ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 });
  }
  private heartOf() {
    const steel = new MeshStandardMaterial({ color: "#5c1a28", metalness: 0.95, roughness: 0.26 });
    this.add(this.heart, this.facing(new CylinderGeometry(HEART + 0.06, HEART - 0.06, 0.16, 96)), steel, -0.09);
    this.face = new MeshPhysicalMaterial({ emissive: "#ffffff", emissiveIntensity: 0.3, metalness: 0.4, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.25, iridescenceIOR: 1.5 });
    this.paint();
    this.add(this.heart, new CircleGeometry(HEART, 96), this.face, 0.001);
    const shining = new MeshBasicMaterial({ color: new Color("#ffd488").multiplyScalar(1.3) });
    this.add(this.heart, new TorusGeometry(HEART + 0.01, 0.022, 10, 128), shining, 0.012).castShadow = false;
    const around = new Mesh(new RingGeometry(HEART - 0.25, HEART + 0.4, 96, 1), new MeshBasicMaterial({ map: this.softRing(), transparent: true, blending: AdditiveBlending, depthWrite: false, color: "#e8a849", opacity: 0.16 }));
    around.position.z = 0.02;
    this.heart.add(around);
    for (const [group, long, wide] of [[this.hands.sun, 1.2, 0.17], [this.hands.moon, 0.86, 0.13]] as const) {
      const shape = new Shape();
      shape.moveTo(-0.3, 0);
      for (const [x, y] of [[-0.24, 0.035], [0.1, 0.02], [long * 0.52, 0.028], [long * 0.56, wide], [long * 0.66, 0.06], [long, 0], [long * 0.66, -0.06], [long * 0.56, -wide], [long * 0.52, -0.028], [0.1, -0.02], [-0.24, -0.035]]) shape.lineTo(x, y);
      shape.closePath();
      this.add(group, new ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.022, bevelSegments: 3 }), this.gold);
      group.position.z = group === this.hands.sun ? 0.2 : 0.11;
      this.heart.add(group);
    }
    this.add(this.heart, this.facing(new CylinderGeometry(0.075, 0.1, 0.24, 24)), this.gold, 0.14);
    this.watch.add(this.heart);
  }
  private softRing() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const c = canvas.getContext("2d")!;
    const g = c.createRadialGradient(256, 256, 256 * ((HEART - 0.25) / (HEART + 0.4)), 256, 256, 256);
    g.addColorStop(0, "#000");
    g.addColorStop(0.38, "#fff");
    g.addColorStop(1, "#000");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    return new CanvasTexture(canvas);
  }
  /** The print of the heart depends on the sky of the person. */
  private paint() {
    this.face.map?.dispose();
    this.face.emissiveMap?.dispose();
    this.face.map = prints.heart(HEART, this.bodies, this.start, false);
    this.face.emissiveMap = prints.heart(HEART, this.bodies, this.start, true);
    this.face.needsUpdate = true;
  }
  private chain() {
    const from = new Vector3(Math.cos(rad(62)) * (RIM + 1), Math.sin(rad(62)) * (RIM + 1), -0.2);
    const curve = new CatmullRomCurve3([from, new Vector3(3.3, 2.5, -0.9), new Vector3(4.25, 0.9, -1.4), new Vector3(3.9, -0.9, -1.2), new Vector3(2.9, -2.3, -0.9), new Vector3(3.6, -3.6, -1.2), new Vector3(4.6, -5.2, -2.2), new Vector3(5.6, -6.8, -3.2)]);
    const count = Math.round(curve.getLength() / 0.07), links = new InstancedMesh(new TorusGeometry(0.044, 0.012, 6, 14), this.gold, count), at = new Object3D();
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      at.position.copy(curve.getPointAt(t));
      at.up.set(0, 0, 1);
      at.lookAt(at.position.clone().add(curve.getTangentAt(t)));
      at.rotateY(Math.PI / 2);
      at.rotateX(i % 2 ? Math.PI / 2 : 0.2);
      at.scale.set(1.35, 1, 1);
      at.updateMatrix();
      links.setMatrixAt(i, at.matrix);
    }
    links.castShadow = true;
    this.watch.add(links);
  }
  /** Words in orbit, lights on the metal and the two rings of the medal that is being told. */
  private around(words: readonly string[]) {
    const ribbon = new Mesh(new RingGeometry(RIM + 0.34, RIM + 0.74, 128, 1), new MeshBasicMaterial({ map: prints.band(words, RIM + 0.74, RIM + 0.42), transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending, color: "#ffcf80" }));
    // It crosses the watch: half of it passes in front and half behind.
    const holder = new Group().add(ribbon);
    holder.rotation.set(-0.3, 0.24, 0);
    this.words.push(ribbon);
    this.watch.add(holder);
    for (const [x, y, z, s] of [[-2.2, 1.95, 0.3, 1.1], [1.5, -2.35, 0.3, 1.3], [2.85, 0.55, 0.3, 0.8], [-2.75, -0.95, 0.3, 0.9], [0.3, 2.85, 0.3, 0.7]]) {
      const sprite = new Sprite(new SpriteMaterial({ map: this.star, blending: AdditiveBlending, depthWrite: false, transparent: true, color: "#ffe2a0" }));
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(s);
      this.watch.add(sprite);
      this.twinkles.push({ sprite, seed: x * 3 + y });
    }
    // Gold dust in the air and a few splinters of glass where the light breaks.
    const dust = new BufferGeometry(), spots = new Float32Array(DUST * 3);
    for (let i = 0; i < DUST; i++) spots.set([(((i * 0.618) % 1) - 0.5) * 20, (((i * 0.381 + i * i * 0.07) % 1) - 0.5) * 11, ((i * 0.27) % 1) * 5 - 3], i * 3);
    dust.setAttribute("position", new BufferAttribute(spots, 3));
    this.dust = new Points(dust, new PointsMaterial({ map: this.halo, size: 0.1, color: "#ffd08a", transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.35 }));
    this.scene.add(this.dust);
    for (const [x, y, size, turn] of [[-7.6, 2.6, 1.5, 0.4], [-8.4, -1.3, 1.1, 2.1], [8.2, 1.7, 1.3, 3.6], [7.4, -2.7, 1, 5.2], [-3.4, 4, 0.8, 1.3], [3.1, -3.9, 0.7, 4.4]]) {
      const shard = new Shape([new Vector2(0, 0), new Vector2(size, size * 0.22), new Vector2(size * 0.3, size * 0.75)]);
      const glass = new Mesh(new ExtrudeGeometry(shard, { depth: 0.01, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 }), new MeshPhysicalMaterial({ color: "#ffb878", transparent: true, opacity: 0.08, metalness: 0.2, roughness: 0.05, iridescence: 1, clearcoat: 1, depthWrite: false }));
      glass.position.set(x, y, -2);
      glass.rotation.set(0.5, 0.6, turn);
      this.scene.add(glass);
      this.shards.push(glass);
    }
    const pale = new MeshStandardMaterial({ color: "#f1ddb0", metalness: 0.9, roughness: 0.25, emissive: "#7a5a24", emissiveIntensity: 0.6 });
    const flat = this.add(this.orbit, new TorusGeometry(1.16, 0.022, 8, 96), pale), inner = this.add(this.orbit, new TorusGeometry(1.03, 0.012, 8, 96), pale), cross = this.add(this.orbit, new TorusGeometry(1.1, 0.02, 8, 96), this.gold);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, rung = new Mesh(new BoxGeometry(0.13, 0.02, 0.02), pale);
      rung.position.set(Math.cos(a) * 1.095, Math.sin(a) * 1.095, 0);
      rung.rotation.z = a;
      flat.add(rung);
    }
    for (const o of [flat, inner]) o.rotation.x = 1.28;
    cross.rotation.set(1.2, 1.0, 0);
    const bead = new Mesh(new CylinderGeometry(0.07, 0.07, 0.07, 16), pale);
    bead.position.x = 1.1;
    cross.add(bead);
    this.orbit.visible = false;
  }

  /** Receives the sky of the person and lets the watch open. */
  async show(bodies: readonly Body[], start: number, links: readonly Link[]) {
    for (const coin of this.coins) this.clear(coin.group), this.scene.remove(coin.group);
    this.coins = [];
    this.bodies = bodies.filter((b) => PLANET_STROKES[b.key]);
    this.start = start;
    this.links = links;
    this.paint();
    const pins = new Group();
    for (const b of this.bodies) {
      const pin = this.add(pins, new CylinderGeometry(0, 0.05, 0.16, 4), this.gold, 0.2);
      const a = rad(b.real);
      pin.position.set(Math.cos(a) * (WELL + 0.06), Math.sin(a) * (WELL + 0.06), 0.2);
      pin.rotation.z = a + Math.PI / 2;
      pin.userData["key"] = b.key;
    }
    this.pins?.removeFromParent();
    this.pins = pins;
    this.rim.add(pins);
    const arts = await Promise.all(this.bodies.map((b) => this.load(artOf(PLANET_STROKES[b.key].arcana))));
    if (this.dead) return;
    this.bodies.forEach((b, i) => this.coins.push(this.coin(b.key, arts[i] as Texture<HTMLImageElement>)));
    this.seat();
    const now = (this.opened = performance.now() - (this.still ? SETTLED : 0));
    this.coins.forEach((coin, i) => (coin.born = now + 1500 + i * 130));
  }
  private coin(key: string, art: Texture<HTMLImageElement>): Coin {
    const group = new Group();
    const [x, y, w] = LOOK[PLANET_STROKES[key].arcana], h = (w * art.image.width) / art.image.height;
    art.repeat.set(w, h);
    art.offset.set(x - w / 2, y - h / 2);
    const face = new MeshStandardMaterial({ map: art, emissiveMap: art, emissive: "#ffffff", emissiveIntensity: 1.15, roughness: 0.5 });
    this.add(group, new CircleGeometry(COIN, 64), face, 0.02);
    const glass = this.add(group, new CircleGeometry(COIN, 64), new MeshBasicMaterial({ map: prints.lens(key), transparent: true, depthWrite: false }), 0.03);
    glass.castShadow = false;
    this.add(group, new TorusGeometry(COIN + 0.02, 0.045, 14, 72), this.gold);
    this.add(group, new TorusGeometry(COIN + 0.1, 0.008, 6, 72), this.gold);
    const halo = new Sprite(new SpriteMaterial({ map: this.halo, blending: AdditiveBlending, depthWrite: false, transparent: true, color: "#a87a35", opacity: 0.3 }));
    halo.position.z = -0.2;
    halo.scale.setScalar(COIN * 4.2);
    group.add(halo);
    this.scene.add(group);
    return { key, group, seat: new Vector3(), halo, face, front: 0, near: 0, born: 0 };
  }
  /** Gives every medal a seat, keeping their order and the whole circle as close as possible to the real sky. */
  private seat() {
    const all = this.plan.seats, n = this.coins.length;
    if (!n || !all.length) {
      // Without medals there is nothing to tie: the threads of the other layout go away.
      this.weave();
      this.call();
      return;
    }
    const seats = Array.from({ length: n }, (_, i) => all[Math.floor((i * all.length) / n)]);
    const order = this.bodies.map((b, i) => ({ i, a: (((b.real + this.start) % 360) + 360) % 360 })).sort((a, b) => a.a - b.a);
    const away = (shift: number) =>
      order.reduce((sum, o, k) => {
        const s = seats[(k + shift) % n], d = Math.abs((((Math.atan2(s.y, s.x) * 180) / Math.PI - o.a + 540) % 360) - 180);
        return sum + d * d;
      }, 0);
    const best = order.map((_, shift) => shift).reduce((a, b) => (away(b) < away(a) ? b : a), 0);
    order.forEach((o, k) => {
      const s = seats[(k + best) % n];
      this.coins[o.i].seat.set(s.x * this.spread, s.y, 0.4);
    });
    this.weave();
    this.call();
  }
  /** Brings one medal to the front, in the middle, while everything else goes into the dark. */
  tell(key: string) {
    if (key === this.lit) return;
    this.lit = key;
    this.called = performance.now() - (this.still ? SETTLED : 0);
    this.call();
  }
  /** A place closer to the eye that looks the same, from here, as the one behind it. */
  private forward(seat: Vector3, z: number, to = new Vector3()) {
    const eye = this.camera.position, k = (eye.z - z) / (eye.z - seat.z);
    return { at: to.copy(seat).sub(eye).multiplyScalar(k).add(eye), k };
  }
  /** A thread between two medals, from edge to edge, so that it never crosses a face. */
  private tie(a: Vector3, b: Vector3, ra: number, rb: number, sag: number, width: number, tense: boolean) {
    const along = b.clone().sub(a).normalize(), from = a.clone().addScaledVector(along, ra), to = b.clone().addScaledVector(along, -rb);
    const bend = from.clone().lerp(to, 0.5);
    // A loose thread: it hangs a little.
    bend.y -= from.distanceTo(to) * sag;
    const thread = new Thread(from, bend, to, width, tense, this.star);
    this.scene.add(thread.group);
    return thread;
  }
  private cut(threads: readonly Thread[]) {
    for (const thread of threads) thread.group.removeFromParent(), thread.dispose();
  }
  private coinOf(key: string) {
    return this.coins.find((coin) => coin.key === key);
  }
  /** Ties the medal that is told to each one that it touches. */
  private call() {
    this.cut(this.calls.map(({ thread }) => thread));
    this.calls = [];
    if (!this.lit || !this.plan.seats.length) return;
    const from = new Vector3(0, this.plan.y + STAGE.y, STAGE.z - 0.3);
    for (const { other, tense } of linksFrom(this.lit, this.links)) {
      const coin = this.coinOf(other);
      if (!coin) continue;
      const { at, k } = this.forward(coin.seat, CALLED);
      this.calls.push({ key: other, light: 0, thread: this.tie(from, at, COIN * STAGE.size, COIN * this.plan.coin * k, 0.05, 0.016, tense) });
    }
  }
  /** The figure that the threads of the whole sky make between the medals, before the watch. */
  private weave() {
    this.cut(this.figure);
    this.figure = [];
    if (!this.plan.seats.length) return;
    for (const { from, to, tense } of this.links) {
      const [a, b] = [from, to].map((key) => this.coinOf(key));
      if (!a || !b) continue;
      const start = this.forward(a.seat, WOVEN), end = this.forward(b.seat, WOVEN), r = COIN * this.plan.coin * 1.1;
      this.figure.push(this.tie(start.at, end.at, r * start.k, r * end.k, 0.015, 0.008, tense));
    }
  }
  /** Names that follow the medals on the screen. */
  label(tags: { key: string; element: HTMLElement }[]) {
    this.tags = tags.map((tag) => ({ ...tag, half: Math.max(...Array.from(tag.element.querySelectorAll<HTMLElement>("strong, span"), (words) => words.offsetWidth / 2)) + 6 }));
    this.open();
    this.seat();
  }
  point(x: number, y: number) {
    this.pointer.tx = x;
    this.pointer.ty = y;
  }
  /** `head`, `foot` and `side` are the pixels that something else covers at the top, the bottom and the right. */
  resize(w: number, h: number, head: number, foot: number, side = 0) {
    this.size = { w, h };
    const free = h - head - foot;
    this.plan = side ? CLOSE : w / free < 0.85 ? TALL : w < NARROW ? CLOSE : WIDE;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    const { plan } = this, tan = Math.tan(rad(this.camera.fov / 2));
    // The plan must fit above the foot; the camera looks a little lower so its centre stays in the free part.
    const unit = Math.min((w - side) / plan.w, free / plan.h);
    this.unit = unit;
    this.camera.aspect = w / h;
    this.camera.position.set(0, 0, h / unit / 2 / tan);
    this.camera.setViewOffset(w, h, side / 2, (foot - head) / 2, w, h);
    this.camera.updateProjectionMatrix();
    this.watch.scale.setScalar(plan.watch);
    this.watch.position.y = plan.y;
    this.open();
    this.seat();
  }

  /** Opens the circle of medals as far as the words beside them still fit the screen. */
  private open() {
    const { plan, unit, size } = this;
    this.spread = Math.min(WIDEST, size.w / unit / plan.w);
    if (plan !== WIDE) return;
    const words = Math.max(0, ...this.tags.map((tag) => tag.half * 2)), far = Math.max(...plan.seats.map((seat) => seat.x));
    this.spread = Math.min(this.spread, ((size.w / 2 - words - EDGE) / unit - COIN * plan.coin) / far);
  }

  private readonly tick = (now: number) => {
    if (this.dead) return;
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000), s = this.still ? 0 : now / 1000;
    this.last = now;
    const p = this.pointer;
    p.x += (p.tx - p.x) * 0.05;
    p.y += (p.ty - p.y) * 0.05;
    const found = this.opened !== null, since = performance.now() - (this.opened ?? 0);
    const part = (from: number, ms: number) => !found ? 0 : Math.min(1, Math.max(0, (since - from) / ms));
    this.watch.rotation.set(LEAN.x - p.y * 0.07 + Math.sin(s * 0.5) * 0.02, LEAN.y + p.x * 0.1 + Math.sin(s * 0.37) * 0.025, 0);
    for (const g of this.gears) g.mesh.rotation.z += this.still ? 0 : g.speed * dt;
    if (!this.still) for (const w of this.words) w.rotation.z += dt * 0.07;
    this.shards.forEach((shard, i) => shard.rotation.set(0.5 + Math.sin(s * 0.3 + i) * 0.25, 0.6 + Math.cos(s * 0.24 + i) * 0.3, shard.rotation.z));
    if (this.dust) this.dust.position.set(Math.sin(s * 0.1) * 0.4, ((s * 0.06) % 1) - 0.5, 0);
    const { sun, moon } = this.hands;
    if (!found) {
      // Nothing known yet: the sky runs backwards.
      if (!this.still) {
        this.rim.rotation.z += dt * 0.9;
        sun.rotation.z += dt * 5;
        moon.rotation.z += dt * 1.4;
      }
    } else {
      const turn = ease(part(0, 2100)), place = (key: string) => rad((this.bodies.find((b) => b.key === key)?.real ?? 0) + this.start);
      this.rim.rotation.z = rad(this.start) - (1 - turn) * 4;
      sun.rotation.z = place("sun") - (1 - turn) * 15;
      moon.rotation.z = place("moon") - (1 - turn) * 8;
    }
    const up = ease(part(900, 1500));
    this.heart.position.copy(HEART_UP).multiplyScalar(up).add(new Vector3(0, 0, 0.1 + Math.sin(s * 0.9) * 0.03 * up));
    this.heart.rotation.set(-0.1 * up, 0.16 * up, 0);
    for (const { sprite, seed } of this.twinkles) sprite.material.opacity = 0.08 + 0.3 * Math.max(0, Math.sin(s * 1.1 + seed * 2.1)) ** 3;
    this.threads(since, dt);
    this.medals(s, dt);
    this.renderer.render(this.scene, this.camera);
    this.place();
  };
  private threads(since: number, dt: number) {
    const k = this.still ? 1 : Math.min(1, dt * 5), run = (from: number, ms: number) => ease(Math.min(1, Math.max(0, from / ms)));
    const told = this.bodies.find(({ key }) => key === this.lit), passed = performance.now() - this.called;
    this.figure.forEach((thread, i) => thread.draw(this.opened === null ? 0 : run(since - WEAVE.wait - i * WEAVE.apart, WEAVE.ms), 0.55 * (1 - this.gleam)));
    this.calls.forEach((call, i) => {
      const gone = run(passed - RUN.wait - i * RUN.apart, RUN.ms);
      call.light = gone;
      call.thread.draw(gone, 1);
    });
    this.gleam += (+!!told - this.gleam) * k;
    if (!this.sign) return;
    this.sign.visible = this.gleam > 0.01;
    this.sign.material.opacity = this.gleam;
    if (told) this.turnSign(Math.floor((((told.real % 360) + 360) % 360) / 30));
  }
  /** The piece keeps the drawing of the rim under it, so it is cut again instead of turned. */
  private turnSign(sign: number) {
    if (!this.sign || this.sign.userData["sign"] === sign) return;
    this.sign.userData["sign"] = sign;
    this.sign.geometry.dispose();
    this.sign.geometry = new RingGeometry(WELL, BEZEL, 24, 1, (sign * Math.PI) / 6, Math.PI / 6);
  }
  private medals(s: number, dt: number) {
    let told: Coin | undefined;
    let front = 0;
    this.coins.forEach((coin, i) => {
      const lit = coin.key === this.lit && this.plan.seats.length > 0, k = this.still ? 1 : Math.min(1, dt * 5);
      if (lit) told = coin;
      coin.front += (+lit - coin.front) * k;
      front = Math.max(front, coin.front);
      coin.near += ((this.calls.find((c) => c.key === coin.key)?.light ?? 0) - coin.near) * k;
      const seat = this.forward(coin.seat, CALLED, this.seatNow), size = this.plan.coin * (1 + (seat.k - 1) * coin.near);
      const grow = spring(Math.min(1, Math.max(0, (performance.now() - coin.born) / 700)));
      coin.group.visible = performance.now() > coin.born && this.plan.seats.length > 0;
      coin.group.scale.setScalar(Math.max(0.001, grow * (size + (STAGE.size - size) * coin.front)));
      coin.group.position.copy(coin.seat).lerp(seat.at, coin.near).lerp(this.stage.set(0, this.plan.y + STAGE.y, STAGE.z), coin.front);
      coin.group.position.y += Math.sin(s * 0.8 + i) * 0.05;
      coin.group.rotation.set(-this.pointer.y * 0.2 + Math.sin(s * 0.6 + i * 2) * 0.1, this.pointer.x * 0.25 + Math.sin(s * 0.5 + i) * 0.16, 0);
      coin.face.emissiveIntensity = 1.15 + 0.6 * coin.front;
      coin.halo.material.opacity = 0.3 + 0.4 * coin.front;
    });
    this.dark.material.opacity = front * 0.8;
    this.dark.visible = front > 0.01;
    this.orbit.visible = !!told?.group.visible;
    if (!told) return;
    this.orbit.position.copy(told.group.position);
    this.orbit.scale.copy(told.group.scale).multiplyScalar(0.92);
    this.orbit.children[0].rotation.z = s * 0.3;
    this.orbit.children[2].rotation.z = -s * 0.7;
  }
  private readonly spot = new Vector3();
  private readonly stage = new Vector3();
  private readonly seatNow = new Vector3();
  private place() {
    const { w, h } = this.size;
    for (const { key, element, half } of this.tags) {
      const coin = this.coins.find((c) => c.key === key);
      if (!coin?.group.visible) { element.style.visibility = "hidden"; continue; }
      const edge = this.spot.copy(coin.group.position);
      const middle = edge.clone().project(this.camera);
      edge.y -= (COIN + 0.1) * coin.group.scale.x;
      edge.project(this.camera);
      const x = ((middle.x + 1) / 2) * w, y = ((1 - middle.y) / 2) * h, reach = ((middle.y - edge.y) / 2) * h ;
      element.style.visibility = "visible";
      element.style.setProperty("--reach", `${reach}px`);
      // Under a medal close to the edge the words move inwards.
      element.style.setProperty("--shift", `${Math.max(0, half - x) - Math.max(0, x + half - w)}px`);
      element.dataset["side"] = key === this.lit ? "stage" : this.plan === TALL ? "under" : middle.x < 0 ? "left" : "right";
      element.style.translate = `${x}px ${y}px`;
    }
  }
}
