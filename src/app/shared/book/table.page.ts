import { afterNextRender, computed, DestroyRef, Directive, ElementRef, inject, signal, viewChild } from "@angular/core";
import { kindFor } from "./measures";
import type { TableScene } from "./table.scene";

/** A screen whose papers lie on the host's table. Without WebGL the same papers are laid out flat. */
@Directive({
  host: {
    "(window:resize)": "measure()",
    "(document:pointermove)": "lean($event)",
  },
})
export abstract class TablePage<S extends TableScene> {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>("canvas");
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef);
  protected scene?: S;
  protected readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  protected alive = true;

  readonly size = signal({ width: innerWidth, height: innerHeight });
  readonly kind = computed(() => kindFor(this.size().width, this.size().height));
  readonly book = signal<"closed" | "open" | "flat">("closed");
  readonly drawn = signal(false);

  /** Creates the scene of the screen; its code is only downloaded here. */
  protected abstract create(canvas: HTMLCanvasElement): Promise<S>;
  /** Loads what the scene shows. */
  protected abstract build(scene: S): Promise<void>;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.alive = false;
      this.scene?.dispose();
    });
    afterNextRender(() => void this.lay());
  }
  /** Lays the book on the table and opens it. */
  private async lay() {
    let scene: S | undefined;
    try {
      const made = (scene = await this.create(this.canvas().nativeElement));
      if (!this.alive) return made.dispose();
      made.resize(innerWidth, innerHeight, this.kind());
      await this.build(made);
      if (!this.alive) return made.dispose();
      this.scene = made;
      made.resize(innerWidth, innerHeight, this.kind());
      this.root.nativeElement.querySelectorAll<HTMLElement>("[data-paper]").forEach((el) => made.anchor(el.dataset["paper"]!, el));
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
    if (innerWidth === this.size().width && document.activeElement instanceof HTMLTextAreaElement) return;
    this.size.set({ width: innerWidth, height: innerHeight });
    this.scene?.resize(innerWidth, innerHeight, this.kind());
  }
  lean(e: PointerEvent) {
    if (!this.still && e.pointerType !== "touch") this.scene?.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  }
}
