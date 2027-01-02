import { Component, computed, input } from "@angular/core";
import { figureOf } from "./figure";

/** Shows the drawing of the nameless card; its thread is drawn line by line. */
@Component({
  selector: "arcana-nameless-figure",
  standalone: true,
  host: { "aria-hidden": "true" },
  template: `<svg viewBox="-100 -100 200 200">
    @let f = figure();
    @for (r of f.rings; track r) { <circle [attr.r]="r" class="faint" /> }
    @for (d of f.web; track $index) { <path [attr.d]="d" class="web" /> }
    @for (p of f.petals; track $index) {
      <path [attr.d]="p.shape" class="petal" [class.found]="p.found" />
      @if (p.found) { <circle class="bead" [attr.cx]="p.bead.x" [attr.cy]="p.bead.y" r="2.4" /> }
      @else { <path [attr.d]="p.vein" class="faint" /> }
    }
    @for (d of f.thread; track d; let i = $index) { <path [attr.d]="d" class="thread" pathLength="1" [style.animation-delay.ms]="i * 90" /> }
  </svg>`,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; overflow: visible; fill: none; stroke: currentColor; }
    .faint { stroke-width: .6; opacity: .5; }
    .web { stroke-width: .45; opacity: .32; }
    .petal { stroke-width: .8; stroke-linejoin: round; fill: currentColor; fill-opacity: .05; }
    .petal.found { fill-opacity: .88; }
    .bead { fill: currentColor; stroke: none; }
    .thread { stroke-width: 1.1; stroke-linecap: round; stroke-dasharray: 1; animation: trace 1s ease-out both; }
    @keyframes trace { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  `,
})
export class NamelessFigureComponent {
  /** Cards in the order they were found. */
  readonly path = input.required<{ card_id: string }[]>();
  readonly total = input.required<number>();
  readonly figure = computed(() => figureOf(this.path(), this.total()));
}
