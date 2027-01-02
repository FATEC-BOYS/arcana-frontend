import { AdditiveBlending, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, QuadraticBezierCurve3, Sprite, SpriteMaterial, Texture, TubeGeometry, Vector3 } from "three";

const STEPS = 48, SIDES = 6;
/** Flowing threads are gold; those that pull against each other are ruby. */
const TONES = { gold: ["#ffe6ae", "#d08a2c"], ruby: ["#e8705a", "#a3182f"] } as const;

/** A lit thread between two points, which runs from the first to the second. */
export class Thread {
  readonly group = new Group();
  private readonly tubes: { geometry: BufferGeometry; material: MeshBasicMaterial; strength: number }[];
  private readonly head: Sprite;
  private readonly curve: QuadraticBezierCurve3;

  constructor(from: Vector3, bend: Vector3, to: Vector3, width: number, tense: boolean, star: Texture) {
    this.curve = new QuadraticBezierCurve3(from, bend, to);
    const [core, glow] = TONES[tense ? "ruby" : "gold"];
    this.tubes = ([[width, core, 1], [width * 2.6, glow, 0.34], [width * 6, glow, 0.13]] as const).map(([r, color, strength]) => {
      const geometry = new TubeGeometry(this.curve, STEPS, r, SIDES);
      const material = new MeshBasicMaterial({ color: new Color(color), transparent: true, depthWrite: false, blending: AdditiveBlending });
      this.group.add(new Mesh(geometry, material));
      return { geometry, material, strength };
    });
    this.head = new Sprite(new SpriteMaterial({ map: star, color: core, blending: AdditiveBlending, depthWrite: false, transparent: true }));
    this.head.scale.setScalar(width * 42);
    this.group.add(this.head);
  }
  /** `run` is how far it went, from 0 to 1; `light` how bright it is. */
  draw(run: number, light: number) {
    this.group.visible = run > 0 && light > 0.004;
    if (!this.group.visible) return;
    for (const { geometry, material, strength } of this.tubes) {
      geometry.setDrawRange(0, Math.ceil(run * STEPS) * SIDES * 6);
      material.opacity = strength * light;
    }
    this.head.visible = run < 1;
    if (this.head.visible) this.curve.getPointAt(run, this.head.position);
  }
  dispose() {
    for (const { geometry, material } of this.tubes) {
      geometry.dispose();
      material.dispose();
    }
    // The picture of the star belongs to the watch.
    this.head.material.dispose();
  }
}
