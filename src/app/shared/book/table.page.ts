import { afterNextRender, computed, DestroyRef, Directive, ElementRef, inject, signal, viewChild } from "@angular/core";
import { kindFor } from "./measures";
import type { TableScene } from "./table.scene";

/** A screen whose papers lie on the host's table. Without WebGL the same papers are laid out flat. */
@Directive({
  host: {
    "(window:resize)": "measure()",
  },
})
export abstract class TablePage<S extends TableScene> {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>("canvas");
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef);
  scene?: S;
  protected readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  protected alive = true;

  /** The screen below the bar of the site. */
  private room() {
    const { clientWidth, clientHeight } = this.canvas().nativeElement.parentElement!;
    return { width: clientWidth || innerWidth, height: clientHeight || innerHeight };
  }
  readonly size = signal({ width: innerWidth, height: innerHeight });
  readonly kind = computed(() => kindFor(this.size().width, this.size().height));
  readonly book = signal<"closed" | "open" | "flat">("closed");
  readonly drawn = signal(false);
  /** How much of the screen has arrived, from 0 to 1. It never goes back when more things are asked for. */
  readonly arrived = signal(0);

  /** Creates the scene of the screen; its code is only downloaded here. */
  protected abstract create(canvas: HTMLCanvasElement): Promise<S>;
  /** Loads what the scene shows. */
  protected abstract build(scene: S): Promise<void>;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.alive = false;
      this.scene?.dispose();
    });
    afterNextRender(() => {
      this.size.set(this.room());
      const canvas = this.canvas().nativeElement;
      canvas.addEventListener("click", (e) => this.scene?.poke(e.offsetX, e.offsetY));
      canvas.addEventListener("pointermove", (e) => (canvas.style.cursor = this.scene?.over(e.offsetX, e.offsetY) ? "pointer" : ""));
      if (this.wanted()) void this.lay();
    });
  }
  /** Whether the table is shown as soon as the page opens. */
  protected wanted() {
    return true;
  }
  /** Lays the book on the table and opens it. */
  protected async lay() {
    let scene: S | undefined;
    try {
      const made = (scene = await this.create(this.canvas().nativeElement));
      if (!this.alive) return made.dispose();
      // The code of the scene has just arrived; laying everything on the table is the last step.
      const arrived = (items: number, asked: number) => this.arrived.update((was) => Math.max(was, (items + 1) / (asked + 2)));
      made.arrivals.onProgress = (_, items, asked) => arrived(items, asked);
      made.resize(this.size().width, this.size().height, this.kind());
      await this.build(made);
      if (!this.alive) return made.dispose();
      this.scene = made;
      made.resize(this.size().width, this.size().height, this.kind());
      this.root.nativeElement.querySelectorAll<HTMLElement>("[data-paper]").forEach((el) => made.anchor(el.dataset["paper"]!, el));
      this.arrived.set(1);
      this.drawn.set(true);
      await made.open();
      if (this.alive) this.book.set("open");
    } catch (e) {
      if (!this.alive) return;
      console.warn("The diary could not be drawn in 3D", e);
      scene?.dispose();
      this.scene = undefined;
      this.book.set("flat");
    }
  }
  measure() {
    // The on-screen keyboard only takes height away; the book must not shrink under it.
    const room = this.room();
    if (room.width === this.size().width && document.activeElement instanceof HTMLTextAreaElement) return;
    this.size.set(room);
    this.scene?.resize(room.width, room.height, this.kind());
  }
}
