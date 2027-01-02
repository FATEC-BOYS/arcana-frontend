import { afterNextRender, Component, computed, ElementRef, inject, Injector, linkedSignal, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { errorText } from "../../core/api/arcana.service";
import { instants, nowIn } from "../../shared/sky/instant";
import { PlaceFieldComponent } from "../../shared/sky/place-field.component";
import { Place, PlacesService } from "../../shared/sky/places.service";
import { TornPaperComponent } from "../../shared/ui/torn-paper.component";
import { EVENING, Model, MODELS, Palette, PALETTES, Recipe } from "./sky-press";
import { SkyPreviewComponent } from "./sky-preview.component";
import { TakeHomeComponent } from "./take-home.component";

/** Each occasion suggests a title; whoever makes the frame can write another. */
const OCCASIONS = [
  { name: "Nascimento", title: "O céu do seu primeiro dia" },
  { name: "Casamento", title: "O céu do nosso sim" },
  { name: "Encontro", title: "O céu do nosso encontro" },
  { name: "Outra", title: "O céu daquele dia" },
];
const TODAY = "O céu de agora";
/** The moon grows from one step to the next, until it is full. */
const STEPS = [
  { name: "O dia", moon: "M0-9.5A9.5 9.5 0 0 1 0 9.5A12.5 12.5 0 0 0 0-9.5Z" },
  { name: "O lugar", moon: "M0-9.5A9.5 9.5 0 0 1 0 9.5Z" },
  { name: "Dedicatória", moon: "M0-9.5A9.5 9.5 0 0 1 0 9.5A12.5 12.5 0 0 1 0-9.5Z" },
  { name: "O quadro", moon: "M0-9.5A9.5 9.5 0 0 1 0 9.5A9.5 9.5 0 0 1 0-9.5Z" },
];
/** What still has to be written, and in which step. */
interface Gap { step: number; field: string; says: string }

/** The sky of a day that matters, as a frame for the wall. The server draws it. */
@Component({
  standalone: true,
  imports: [FormsModule, PlaceFieldComponent, SkyPreviewComponent, TakeHomeComponent, TornPaperComponent],
  host: { "(pointermove)": "lean($event)", "(pointerleave)": "tilt.set([0, 0])" },
  templateUrl: "./night-frame.page.html",
  styleUrl: "./night-frame.page.css",
})
export class NightFramePage {
  readonly occasions = OCCASIONS;
  readonly steps = STEPS;
  readonly last = STEPS.length - 1;
  readonly step = signal(0);
  readonly palettes = Object.entries(PALETTES).map(([key, name]) => ({ key: key as Palette, name }));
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
  readonly palette = signal<Palette>("wine");
  /** Why the sky of now could not be found. */
  readonly error = signal("");
  readonly tilt = signal<[number, number]>([0, 0]);
  /** Where the clock of this device is: the sky that hangs here before any choice. */
  private readonly here = signal<Place | null>(null);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  private readonly sheets = viewChild.required<ElementRef<HTMLElement>>("sheets");
  private readonly injector = inject(Injector);
  private readonly places = inject(PlacesService);
  private readonly home = viewChild.required(TakeHomeComponent);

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
  /** The first thing that is missing for the frame to be made. */
  private readonly gap = computed<Gap | null>(() => {
    if (!this.date()) return { step: 0, field: "night-date", says: "Escolha a data." };
    if (!this.unknown() && !this.time()) return { step: 0, field: "night-time", says: "Escreva a hora ou marque que não sabe." };
    if (!this.place()) return { step: 1, field: "night-place", says: "Escolha a cidade na lista." };
    return this.recipe() ? null : { step: 0, field: "night-time", says: "Escolha outra hora." };
  });
  /** What is being asked for; it goes away when something is filled in. */
  readonly asking = linkedSignal({ source: this.gap, computation: () => "" });
  /** The sky on the wall is already the one of the person. In the last step the paper makes the same invitation. */
  readonly inviting = computed(() => !!this.home().offer() && !!this.recipe() && this.step() < this.last);
  private readonly look = computed(() => ({ model: this.model(), palette: this.palette(), second: this.second(), names: this.names().trim() }));
  /** Before any choice, the sky of now. */
  readonly hung = computed<Recipe | null>(() => {
    const here = this.here(), recipe = this.recipe();
    if (recipe || !here) return recipe;
    return { ...nowIn(here.timezone), place: here, ...this.look(), title: this.title().trim() || TODAY };
  });

  constructor() {
    void this.locate();
  }
  async locate() {
    this.error.set("");
    try {
      this.here.set(await this.places.largest(Intl.DateTimeFormat().resolvedOptions().timeZone));
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
  choose(name: string) {
    this.occasion.set(OCCASIONS.find((o) => o.name === name) ?? OCCASIONS[0]);
  }
  approach() {
    this.dialog().nativeElement.showModal();
  }
  go(step: number) {
    this.asking.set("");
    this.step.set(step);
  }
  /** Turns to the next step once this one is filled in. */
  next(e: Event) {
    e.preventDefault();
    const gap = this.gap();
    if (gap?.step === this.step()) this.ask(gap);
    else this.go(this.step() + 1);
  }
  /** Goes to the order or, while something is missing, to the step where it is. */
  print() {
    const gap = this.gap();
    if (!gap) return this.home().start();
    this.go(gap.step);
    this.ask(gap);
  }
  private ask({ field, says }: Gap) {
    this.asking.set(says);
    // A step can only take the focus once it is the one in sight.
    afterNextRender(() => this.sheets().nativeElement.querySelector<HTMLInputElement>("#" + field)?.focus(), { injector: this.injector });
  }
  lean(e: PointerEvent) {
    if (e.pointerType !== "touch") this.tilt.set([(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]);
  }
}
