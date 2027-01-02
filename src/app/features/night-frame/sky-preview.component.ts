import { Component, DestroyRef, effect, inject, input, signal } from "@angular/core";
import { errorText } from "../../core/api/arcana.service";
import { Recipe, SkyPress } from "./sky-press";

/** Wait after the last change before asking for another drawing. */
const SETTLE_MS = 500;

/** The preview of a frame, drawn by the server. The last one stays on the wall until the next arrives. */
@Component({
  selector: "arcana-sky-preview",
  standalone: true,
  exportAs: "preview",
  host: { "[class.ready]": "!!picture()", "[attr.aria-busy]": "busy()" },
  template: `
    @if (picture(); as src) { <img [src]="src" width="848" height="1200" alt="Prévia do quadro, com a marca d'água do Arcana" /> }
    @if (busy()) { <span role="status">Desenhando o céu…</span> }
  `,
  styles: `
    :host { position: relative; display: block; aspect-ratio: 848 / 1200; background: #14050a; }
    img { display: block; width: 100%; height: 100%; transition: opacity .35s; }
    :host([aria-busy="true"]) img { opacity: .55; }
    span { position: absolute; inset: auto 0 0; padding: 10px; background: linear-gradient(#0000, #14050ae6); color: #f2e0c4; font: 600 19px/1.3 "Cormorant Garamond", serif; text-align: center; }
  `,
})
export class SkyPreviewComponent {
  readonly recipe = input.required<Recipe | null>();
  readonly picture = signal("");
  /** The recipe of the picture that is shown, which may be older than the one asked for. */
  readonly drawn = signal<Recipe | null>(null);
  readonly busy = signal(false);
  readonly error = signal("");
  private readonly again = signal(0);
  private readonly press = inject(SkyPress);
  private asked = false;

  constructor() {
    effect((clean) => {
      const recipe = this.recipe(), stop = new AbortController();
      this.again();
      if (!recipe) return;
      const wait = setTimeout(() => void this.ask(recipe, stop.signal), this.asked ? SETTLE_MS : 0);
      this.asked = true;
      clean(() => {
        clearTimeout(wait);
        stop.abort();
      });
    });
    inject(DestroyRef).onDestroy(() => this.show(""));
  }
  retry() {
    this.again.update((n) => n + 1);
  }
  private show(src: string) {
    if (this.picture()) URL.revokeObjectURL(this.picture());
    this.picture.set(src);
  }
  private async ask(recipe: Recipe, signal: AbortSignal) {
    this.busy.set(true);
    this.error.set("");
    try {
      const picture = await this.press.preview(recipe, signal);
      if (signal.aborted) return;
      this.show(URL.createObjectURL(picture));
      this.drawn.set(recipe);
    } catch (e) {
      if (!signal.aborted) this.error.set(errorText(e));
    } finally {
      // Another drawing may have been asked for in the meantime; then it is the one that ends the wait.
      if (!signal.aborted) this.busy.set(false);
    }
  }
}
