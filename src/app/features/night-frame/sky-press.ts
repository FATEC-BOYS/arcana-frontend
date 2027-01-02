import { inject, Injectable } from "@angular/core";
import { ArcanaService } from "../../core/api/arcana.service";
import { Place } from "../../shared/sky/places.service";

/** What the server knows how to draw. */
export const MODELS = { watch: "Relógio", line: "Linha", atlas: "Atlas" };
export const PALETTES = { wine: "Vinho", ruby: "Rubi", letter: "Carta", black: "Preto" };
/** Every art by its name: the skies above, and the chart of a birth. */
export const ARTS = { ...MODELS, natal: "Mapa natal" };
export type Model = keyof typeof MODELS;
export type Palette = keyof typeof PALETTES;
/** Everything needed to draw a frame again. */
export interface Recipe {
  model: keyof typeof ARTS; palette: Palette; date: string; /** Null when nobody knows the hour. */ time: string | null;
  /** The second time that an hour happened, when the clock was set back. */ second: boolean;
  place: Place; title: string; names: string;
}
/** Longest words that the art holds. */
export const LENGTHS = { title: 42, names: 48 };
/** Without the hour the server shows the sky of the early evening, when stars are out almost everywhere. */
export const EVENING = "21:00";
/** The files that come with an order, as the server makes them. */
export const FILES = [
  { name: "A4", size: "21 × 29,7 cm", kinds: [{ key: "a4-pdf", label: "PDF", end: "a4.pdf" }, { key: "a4-png", label: "PNG", end: "a4.png" }] },
  { name: "A3", size: "29,7 × 42 cm", kinds: [{ key: "a3-pdf", label: "PDF", end: "a3.pdf" }, { key: "a3-png", label: "PNG", end: "a3.png" }] },
  { name: "Story", size: "Para postar", kinds: [{ key: "story", label: "Imagem", end: "story.jpg" }] },
] as const;
export type FileKind = (typeof FILES)[number]["kinds"][number];

/** Asks the server for the small picture with the watermark. The clean one never comes here before the payment. */
@Injectable({ providedIn: "root" })
export class SkyPress {
  private readonly api = inject(ArcanaService);
  preview = (recipe: Recipe, signal?: AbortSignal) => this.api.picture("/sky/preview", recipe, signal);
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
