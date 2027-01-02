import { Component, computed, ElementRef, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { ApiError, ArcanaService, errorText } from "../../core/api/arcana.service";
import { KeptChart } from "../../core/api/models";
import { PlaceFieldComponent } from "../../shared/sky/place-field.component";
import { Place, PlacesService } from "../../shared/sky/places.service";
import { TornPaperComponent } from "../../shared/ui/torn-paper.component";
import { LENGTHS, Palette, PALETTES, Recipe } from "./sky-press";
import { SkyPreviewComponent } from "./sky-preview.component";
import { TakeHomeComponent } from "./take-home.component";

const TITLE = "O céu em que você chegou";

/** A kept chart as a print for the wall. The birth is already known: only the words and the colour are chosen. */
@Component({
  standalone: true,
  imports: [FormsModule, PlaceFieldComponent, RouterLink, SkyPreviewComponent, TakeHomeComponent, TornPaperComponent],
  host: { "(pointermove)": "lean($event)", "(pointerleave)": "tilt.set([0, 0])" },
  templateUrl: "./natal-frame.page.html",
  styleUrls: ["./night-frame.page.css", "./natal-frame.page.css"],
})
export class NatalFramePage {
  readonly suggested = TITLE;
  readonly lengths = LENGTHS;
  readonly palettes = Object.entries(PALETTES).map(([key, name]) => ({ key: key as Palette, name }));
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get("id")!;
  readonly title = signal("");
  readonly names = signal("");
  readonly palette = signal<Palette>("wine");
  readonly chart = signal<KeptChart | null>(null);
  readonly place = signal<Place | null>(null);
  /** The list does not tell the city of the chart, or the person wants another name: they say what to write. */
  readonly naming = signal(false);
  readonly lost = signal(false);
  readonly asking = signal(false);
  readonly error = signal("");
  readonly tilt = signal<[number, number]>([0, 0]);
  private readonly api = inject(ArcanaService);
  private readonly places = inject(PlacesService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  private readonly home = viewChild.required(TakeHomeComponent);

  readonly recipe = computed<Recipe | null>(() => {
    const birth = this.chart()?.birth_input, place = this.place();
    if (!birth || !place) return null;
    // The sky stays the one of the chart; a chosen city only gives the name.
    const { latitude, longitude, timezone } = birth;
    return {
      model: "natal", palette: this.palette(), date: birth.birth_date, time: birth.birth_time?.slice(0, 5) ?? null, second: birth.fold === 1,
      place: { label: place.label, latitude, longitude, timezone }, title: this.title().trim() || TITLE, names: this.names().trim(),
    };
  });
  readonly selling = computed(() => !!this.home().offer());

  constructor() {
    void this.load();
  }
  async load() {
    this.error.set("");
    try {
      const chart = await this.api.request<KeptChart>("/astrology/charts/" + encodeURIComponent(this.id));
      const place = await this.places.at(chart.birth_input);
      this.place.set(place);
      this.naming.set(!place);
      this.chart.set(chart);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) this.lost.set(true);
      else this.error.set(errorText(e));
    }
  }
  approach() {
    this.dialog().nativeElement.showModal();
  }
  print() {
    this.asking.set(!this.recipe());
    if (this.recipe()) this.home().start();
  }
  lean(e: PointerEvent) {
    if (e.pointerType !== "touch") this.tilt.set([(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]);
  }
}
