import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, output, signal, viewChild, viewChildren } from "@angular/core";
import { ChartData } from "../../core/api/models";
import { SkyWheelComponent } from "./sky-wheel.component";
import type { WatchScene } from "./watch.scene";
import { bodiesOf, linksFrom, linksOf, planetName, signName, signNames, startOf } from "./zodiac";

const degree = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** The birth chart as a pocket watch. Without WebGL the same sky is drawn flat. */
@Component({
  selector: "arcana-sky-watch",
  standalone: true,
  imports: [SkyWheelComponent],
  host: { "(document:pointermove)": "lean($event)", "[class.flat]": "flat()", "[class.focusing]": "!!lit()", "[style.--foot.px]": "foot()", "[style.--head.px]": "head()", "[style.--side.px]": "side()" },
  template: `
    <img class="dome" src="images/ritual/observatory.webp" alt="" />
    <div class="orbits" aria-hidden="true"></div>
    <canvas #canvas aria-hidden="true"></canvas>
    @if (flat() && data(); as sky) { <arcana-sky-wheel [data]="sky" [lit]="lit()" aria-hidden="true" /> }
    <ul aria-label="Planetas do mapa">
      @for (p of planets(); track p.key) {
        <li #tag [attr.data-key]="p.key" [class.lit]="p.key === lit()" [class.called]="tied().has(p.key)" [style.--turn]="tied().get(p.key)?.turn">
          <button type="button" [attr.aria-pressed]="p.key === lit()" (click)="pick.emit(p.key)"><strong>{{ p.name }}</strong><span>{{ p.at }}</span>@if (tied().get(p.key); as t) { <em [class.tense]="t.tense">{{ t.name }}</em> }</button>
        </li>
      }
    </ul>
  `,
  styleUrl: "./sky-watch.component.css",
})
export class SkyWatchComponent {
  /** While there is no chart the watch runs backwards, looking for it. */
  readonly data = input<ChartData>();
  /** Key of the planet being talked about. */
  readonly lit = input("");
  /** Height, in pixels, covered by something else at the bottom. */
  readonly foot = input(0);
  /** The same at the top. */
  readonly head = input(0);
  /** The same at the right. */
  readonly side = input(0);
  readonly pick = output<string>();
  readonly flat = signal(false);
  readonly planets = computed(() =>
    bodiesOf(this.data()).map(({ key, sign, position }) => ({ key, name: planetName(key), at: `${degree.format(position)}° ${signName(sign)}` })),
  );
  private readonly links = computed(() => linksOf(this.data()));
  /** What each planet is to the one being talked about. */
  readonly tied = computed(() => new Map(linksFrom(this.lit(), this.links()).map((link, turn) => [link.other, { ...link, turn }])));
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>("canvas");
  private readonly tags = viewChildren<ElementRef<HTMLElement>>("tag");
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly scene = signal<WatchScene | null>(null);

  constructor() {
    let alive = true;
    const seen = new IntersectionObserver(([entry]) => this.scene()?.rest(!entry.isIntersecting));
    // Also when only the place of the watch in the page changes.
    const size = new ResizeObserver(() => this.measure());
    size.observe(this.root);
    inject(DestroyRef).onDestroy(() => {
      alive = false;
      size.disconnect();
      seen.disconnect();
      this.scene()?.dispose();
    });
    afterNextRender(async () => {
      let made: WatchScene | undefined;
      try {
        const { WatchScene } = await import("./watch.scene");
        if (!alive) return;
        made = new WatchScene(this.canvas().nativeElement, this.still);
        made.resize(this.root.clientWidth, this.root.clientHeight, this.head(), this.foot(), this.side());
        await made.build(signNames);
        if (!alive) return made.dispose();
        this.scene.set(made);
        seen.observe(this.root);
      } catch (e) {
        if (!alive) return;
        console.warn("The watch could not be drawn in 3D", e);
        made?.dispose();
        this.flat.set(true);
      }
    });
    effect(() => {
      const data = this.data();
      if (data) this.scene()?.show(bodiesOf(data), startOf(data), linksOf(data)).catch((e) => console.warn("The medals could not be drawn", e));
    });
    effect(() => this.scene()?.tell(this.lit()));
    effect(() => this.scene()?.label(this.tags().map(({ nativeElement: element }) => ({ key: element.dataset["key"]!, element }))));
    effect(() => {
      this.scene();
      this.foot();
      this.head();
      this.side();
      this.measure();
    });
  }
  private measure() {
    this.scene()?.resize(this.root.clientWidth, this.root.clientHeight, this.head(), this.foot(), this.side());
  }
  lean(e: PointerEvent) {
    if (!this.still && e.pointerType !== "touch") this.scene()?.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  }
}
