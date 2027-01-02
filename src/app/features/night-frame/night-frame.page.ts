import { HttpClient } from "@angular/common/http";
import { afterNextRender, Component, computed, effect, ElementRef, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { firstValueFrom } from "rxjs";
import { errorText } from "../../core/api/arcana.service";
import { Catalogue, firmament } from "../../shared/sky/firmament";
import { instants, nowIn } from "../../shared/sky/instant";
import { PlaceFieldComponent } from "../../shared/sky/place-field.component";
import { Place, PlacesService } from "../../shared/sky/places.service";
import { fonts, Material, Model, MODELS, paint, PALETTES, readable, Words } from "./frame.paint";

/** Each occasion suggests a title; whoever makes the frame can write another. */
const OCCASIONS = [
  { name: "Nascimento", title: "O céu do seu primeiro dia" },
  { name: "Casamento", title: "O céu do nosso sim" },
  { name: "Encontro", title: "O céu do nosso encontro" },
  { name: "Outro dia", title: "O céu daquele dia" },
];
const TODAY = "O céu de agora";
/** Without the hour the sky of the early evening is shown, when stars are out almost everywhere. */
const EVENING = "21:00";
const SETTLE_MS = 250;
/** Width, in pixels, of the frame seen from close. */
const CLOSE = 2400;

const long = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" });
function angle(value: number, [positive, negative]: [string, string]) {
  const minutes = Math.round(Math.abs(value) * 60);
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, "0")}′ ${value < 0 ? negative : positive}`;
}

/** The sky of a day that matters, as a frame for the wall. Everything is worked out on the device. */
@Component({
  standalone: true,
  imports: [FormsModule, PlaceFieldComponent],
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
  private readonly http = inject(HttpClient);
  private readonly places = inject(PlacesService);

  private readonly chosen = computed(() => {
    const date = this.date(), place = this.place(), time = this.unknown() ? EVENING : this.time();
    return date && place && time ? { date, time, place } : null;
  });
  /** None when the clock skipped that hour, two when it happened twice. */
  readonly moments = computed(() => {
    const c = this.chosen();
    return c ? instants(c.date, c.time, c.place.timezone) : null;
  });
  private readonly scene = computed(() => {
    const chosen = this.chosen(), moments = this.moments(), here = this.here();
    if (chosen && moments?.length) {
      const known = !this.unknown();
      return { at: moments[this.second() ? moments.length - 1 : 0], place: chosen.place, words: this.words(chosen.date, known ? chosen.time : null, chosen.place, this.title().trim() || this.occasion().title) };
    }
    if (!here) return null;
    const now = nowIn(here.timezone);
    return { at: new Date(), place: here, words: this.words(now.date, now.time, here, this.title().trim() || TODAY) };
  });

  constructor() {
    afterNextRender(() => void this.load());
    effect((clean) => {
      const scene = this.scene(), source = this.source(), palette = this.palette(), model = this.model();
      if (!scene || !source) return;
      // Painted pixel by pixel for the screen, so thin lines stay clean.
      const wall = this.canvas().nativeElement;
      const wait = setTimeout(() => this.draw(wall, Math.round(wall.clientWidth * devicePixelRatio), scene, source, palette, model), this.painted() ? SETTLE_MS : 0);
      clean(() => clearTimeout(wait));
    });
  }
  async load() {
    this.error.set("");
    const image = async (src: string) => {
      const picture = new Image();
      picture.src = src;
      await picture.decode();
      return picture;
    };
    try {
      const [book, milky, paper, here] = await Promise.all([
        firstValueFrom(this.http.get<Catalogue>("data/sky.json")),
        image("images/sky/milky-way.webp"),
        image("images/book/paper.webp"),
        this.places.largest(Intl.DateTimeFormat().resolvedOptions().timeZone),
        fonts(),
      ]);
      this.here.set(here);
      this.source.set({ book, milky: readable(milky), paper });
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
  private words(date: string, time: string | null, place: Place, title: string): Words {
    const [hour, minute] = (time ?? "").split(":").map(Number);
    return {
      title, names: this.names().trim(),
      when: long.format(new Date(date + "T00:00Z")) + (time ? `, ${time}` : ""),
      where: place.label,
      coordinates: `${angle(place.latitude, ["N", "S"])}, ${angle(place.longitude, ["L", "O"])}`,
      hour: time ? hour + minute / 60 : null,
    };
  }
  private draw(canvas: HTMLCanvasElement, width: number, scene: NonNullable<ReturnType<typeof this.scene>>, source: Material, palette: string, model: Model) {
    const sky = firmament(scene.at, scene.place.latitude, scene.place.longitude);
    paint(canvas, width, model, sky, scene.words, PALETTES[palette], source);
    this.painted.set(true);
  }
  choose(name: string) {
    this.occasion.set(OCCASIONS.find((o) => o.name === name) ?? OCCASIONS[0]);
  }
  approach() {
    const scene = this.scene(), source = this.source();
    if (!scene || !source) return;
    this.dialog().nativeElement.showModal();
    this.draw(this.near().nativeElement, CLOSE, scene, source, this.palette(), this.model());
    const box = this.near().nativeElement.parentElement!;
    box.scrollTo((box.scrollWidth - box.clientWidth) / 2, 0);
  }
  lean(e: PointerEvent) {
    if (e.pointerType !== "touch") this.tilt.set([(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]);
  }
}
