import { Component, computed, ElementRef, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { errorText } from "../../core/api/arcana.service";
import { instants, nowIn } from "../../shared/sky/instant";
import { PlaceFieldComponent } from "../../shared/sky/place-field.component";
import { Place, PlacesService } from "../../shared/sky/places.service";
import { EVENING, Model, MODELS, Palette, PALETTES, Recipe } from "./sky-press";
import { SkyPreviewComponent } from "./sky-preview.component";
import { TakeHomeComponent } from "./take-home.component";

/** Each occasion suggests a title; whoever makes the frame can write another. */
const OCCASIONS = [
  { name: "Nascimento", title: "O céu do seu primeiro dia" },
  { name: "Casamento", title: "O céu do nosso sim" },
  { name: "Encontro", title: "O céu do nosso encontro" },
  { name: "Outro dia", title: "O céu daquele dia" },
];
const TODAY = "O céu de agora";

/** The sky of a day that matters, as a frame for the wall. The server draws it. */
@Component({
  standalone: true,
  imports: [FormsModule, PlaceFieldComponent, SkyPreviewComponent, TakeHomeComponent],
  host: { "(pointermove)": "lean($event)", "(pointerleave)": "tilt.set([0, 0])" },
  templateUrl: "./night-frame.page.html",
  styleUrl: "./night-frame.page.css",
})
export class NightFramePage {
  readonly occasions = OCCASIONS;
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
  private readonly form = viewChild.required<ElementRef<HTMLFormElement>>("form");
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
  /** Goes to the order or, while something is missing, to the first field that is empty. */
  print() {
    if (this.recipe()) return this.home().start();
    const fields = ["night-date", "night-time", "night-place"].map((id) => this.form().nativeElement.querySelector<HTMLInputElement>("#" + id)).filter((field) => !!field);
    // With everything written, what is missing is a city chosen from the list or another hour.
    (fields.find((field) => !field.value) ?? fields.at(this.place() ? 1 : -1))?.focus();
  }
  lean(e: PointerEvent) {
    if (e.pointerType !== "touch") this.tilt.set([(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]);
  }
}
