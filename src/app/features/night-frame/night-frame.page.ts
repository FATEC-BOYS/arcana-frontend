import { afterNextRender, Component, computed, effect, ElementRef, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { errorText } from "../../core/api/arcana.service";
import { instants, nowIn } from "../../shared/sky/instant";
import { PlaceFieldComponent } from "../../shared/sky/place-field.component";
import { Place, PlacesService } from "../../shared/sky/places.service";
import { Material, Model, MODELS, PALETTES } from "./frame.paint";
import { EVENING, Recipe, SkyPress } from "./sky-press";
import { TakeHomeComponent } from "./take-home.component";

/** Each occasion suggests a title; whoever makes the frame can write another. */
const OCCASIONS = [
  { name: "Nascimento", title: "O céu do seu primeiro dia" },
  { name: "Casamento", title: "O céu do nosso sim" },
  { name: "Encontro", title: "O céu do nosso encontro" },
  { name: "Outro dia", title: "O céu daquele dia" },
];
const TODAY = "O céu de agora";
const SETTLE_MS = 250;
/** Width, in pixels, of the frame seen from close. */
const CLOSE = 2400;

/** The sky of a day that matters, as a frame for the wall. Everything is worked out on the device. */
@Component({
  standalone: true,
  imports: [FormsModule, PlaceFieldComponent, TakeHomeComponent],
  host: { "(pointermove)": "lean($event)", "(pointerleave)": "tilt.set([0, 0])" },
  templateUrl: "./night-frame.page.html",
  styleUrl: "./night-frame.page.css",
})
export class NightFramePage {
  readonly occasions = OCCASIONS;
  readonly palettes = Object.entries(PALETTES).map(([key, { name }]) => ({ key, name }));
  readonly models = Object.entries(MODELS).map(([key, name]) => ({ key: key as Model, name }));
  readonly lengths = { title: 42, names: 48 };
  readonly occasion = signal(OCCASIONS[0]);
  readonly title = signal("");
  readonly names = signal("");
  readonly date = signal("");
  readonly time = signal("");
  readonly unknown = signal(false);
  readonly place = signal<Place | null>(null);
  readonly second = signal(false);
  readonly model = signal<Model>("watch");
  readonly palette = signal("night");
  readonly error = signal("");
  readonly painted = signal(false);
  readonly tilt = signal<[number, number]>([0, 0]);
  /** Where the clock of this device is: the sky that hangs here before any choice. */
  private readonly here = signal<Place | null>(null);
  private readonly source = signal<Material | null>(null);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>("canvas");
  private readonly near = viewChild.required<ElementRef<HTMLCanvasElement>>("near");
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  private readonly press = inject(SkyPress);
  private readonly places = inject(PlacesService);

  private readonly chosen = computed(() => {
    const date = this.date(), place = this.place(), time = this.unknown() ? null : this.time();
    return date && place && time !== "" ? { date, time, place } : null;
  });
  /** None when the clock skipped that hour, two when it happened twice. */
  readonly moments = computed(() => {
    const c = this.chosen();
    return c ? instants(c.date, c.time ?? EVENING, c.place.timezone) : null;
  });
  /** What the person chose, complete enough to be taken home. */
  readonly recipe = computed<Recipe | null>(() => {
    const chosen = this.chosen();
    return chosen && this.moments()?.length ? { ...chosen, ...this.look(), title: this.title().trim() || this.occasion().title } : null;
  });
  private readonly look = computed(() => ({ model: this.model(), palette: this.palette(), second: this.second(), names: this.names().trim() }));
  /** Before any choice, the sky of now. */
  private readonly hung = computed<Recipe | null>(() => {
    const here = this.here(), recipe = this.recipe();
    if (recipe || !here) return recipe;
    return { ...nowIn(here.timezone), place: here, ...this.look(), title: this.title().trim() || TODAY };
  });

  constructor() {
    afterNextRender(() => void this.load());
    effect((clean) => {
      const recipe = this.hung(), source = this.source();
      if (!recipe || !source) return;
      // Painted pixel by pixel for the screen, so thin lines stay clean.
      const wall = this.canvas().nativeElement;
      const wait = setTimeout(() => this.draw(wall, Math.round(wall.clientWidth * devicePixelRatio), recipe, source), this.painted() ? SETTLE_MS : 0);
      clean(() => clearTimeout(wait));
    });
  }
  async load() {
    this.error.set("");
    try {
      const [source, here] = await Promise.all([this.press.load(), this.places.largest(Intl.DateTimeFormat().resolvedOptions().timeZone)]);
      this.here.set(here);
      this.source.set(source);
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
  private draw(canvas: HTMLCanvasElement, width: number, recipe: Recipe, source: Material) {
    this.press.draw(canvas, width, recipe, source);
    this.painted.set(true);
  }
  choose(name: string) {
    this.occasion.set(OCCASIONS.find((o) => o.name === name) ?? OCCASIONS[0]);
  }
  approach() {
    const recipe = this.hung(), source = this.source();
    if (!recipe || !source) return;
    this.dialog().nativeElement.showModal();
    this.draw(this.near().nativeElement, CLOSE, recipe, source);
    const box = this.near().nativeElement.parentElement!;
    box.scrollTo((box.scrollWidth - box.clientWidth) / 2, 0);
  }
  lean(e: PointerEvent) {
    if (e.pointerType !== "touch") this.tilt.set([(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]);
  }
}
