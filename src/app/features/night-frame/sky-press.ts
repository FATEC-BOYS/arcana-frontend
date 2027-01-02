import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { Catalogue, firmament } from "../../shared/sky/firmament";
import { instants } from "../../shared/sky/instant";
import { Place } from "../../shared/sky/places.service";
import { fonts, Material, Model, paint, paintStory, PALETTES, readable, Words } from "./frame.paint";

/** Everything needed to draw a frame again, on any device. */
export interface Recipe {
  model: Model; palette: string; date: string; /** Null when nobody knows the hour. */ time: string | null;
  /** The second time that an hour happened, when the clock was set back. */ second: boolean;
  place: Place; title: string; names: string;
}
/** Without the hour the sky of the early evening is shown, when stars are out almost everywhere. */
export const EVENING = "21:00";
/** The file for the wall: 30 by 40 centimetres, at 300 dots per inch. */
export const PRINT = { width: 3543, dpi: 300, label: "30 × 40 cm" };
/** Width of the art inside the picture for the phone. */
const STORY = 1720;

const long = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" });
function angle(value: number, [positive, negative]: [string, string]) {
  const minutes = Math.round(Math.abs(value) * 60);
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, "0")}′ ${value < 0 ? negative : positive}`;
}
function words({ date, time, place, title, names }: Recipe): Words {
  const [hour, minute] = (time ?? "").split(":").map(Number);
  return {
    title, names,
    when: long.format(new Date(date + "T00:00Z")) + (time ? `, ${time}` : ""),
    where: place.label,
    coordinates: `${angle(place.latitude, ["N", "S"])}, ${angle(place.longitude, ["L", "O"])}`,
    hour: time ? hour + minute / 60 : null,
  };
}
const jpeg = (canvas: HTMLCanvasElement) => new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("The picture could not be made"))), "image/jpeg", .95));

/** Draws the sky of a recipe, on the screen or as a file. Everything happens on the device. */
@Injectable({ providedIn: "root" })
export class SkyPress {
  private readonly http = inject(HttpClient);
  private material?: Promise<Material>;

  load() {
    this.material ??= this.gather().catch((e) => {
      this.material = undefined;
      throw e;
    });
    return this.material;
  }
  private async gather(): Promise<Material> {
    const image = async (src: string) => {
      const picture = new Image();
      picture.src = src;
      await picture.decode();
      return picture;
    };
    const [book, milky, paper] = await Promise.all([firstValueFrom(this.http.get<Catalogue>("data/sky.json")), image("images/sky/milky-way.webp"), image("images/book/paper.webp"), fonts()]);
    return { book, milky: readable(milky), paper };
  }
  draw(canvas: HTMLCanvasElement, width: number, recipe: Recipe, material: Material) {
    const { place } = recipe, moments = instants(recipe.date, recipe.time ?? EVENING, place.timezone);
    if (!moments.length) throw new Error("That hour did not exist");
    const sky = firmament(moments[recipe.second ? moments.length - 1 : 0], place.latitude, place.longitude);
    paint(canvas, width, recipe.model, sky, words(recipe), PALETTES[recipe.palette], material);
  }
  async story(recipe: Recipe) {
    const art = document.createElement("canvas"), canvas = document.createElement("canvas");
    this.draw(art, STORY, recipe, await this.load());
    paintStory(canvas, art, location.host);
    return jpeg(canvas);
  }
  async print(recipe: Recipe) {
    const canvas = document.createElement("canvas");
    this.draw(canvas, PRINT.width, recipe, await this.load());
    const bytes = new Uint8Array(await (await jpeg(canvas)).arrayBuffer());
    // The header says how many dots fit in an inch, so the print shop opens it in the right size.
    if (String.fromCharCode(...bytes.subarray(6, 10)) === "JFIF") bytes.set([1, PRINT.dpi >> 8, PRINT.dpi & 255, PRINT.dpi >> 8, PRINT.dpi & 255], 13);
    return new Blob([bytes], { type: "image/jpeg" });
  }
}
/** On the phone the picture goes to the sheet of sharing, where it can be kept or posted; elsewhere it is downloaded. */
export async function handOver(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
