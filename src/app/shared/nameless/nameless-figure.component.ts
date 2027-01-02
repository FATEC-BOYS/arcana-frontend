import { Component, computed, input } from "@angular/core";
import { figureOf, RADIUS } from "./figure";

/** Shows the drawing of the nameless card, line by line. */
@Component({
  selector: "arcana-nameless-figure",
  standalone: true,
  host: { "aria-hidden": "true" },
  template: `<svg viewBox="-100 -100 200 200">
    <circle [attr.r]="radius" class="ring" />
    @for (d of lines(); track d; let i = $index) {
      <path [attr.d]="d" pathLength="1" [style.animation-delay.ms]="i * 90" />
    }
    @for (p of points(); track $index) {
      <circle class="star" [attr.cx]="p.x" [attr.cy]="p.y" [attr.r]="$first || $last ? 3.4 : 2" />
    }
  </svg>`,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; overflow: visible; fill: none; stroke: currentColor; }
    .ring { stroke-width: .5; opacity: .45; }
    path { stroke-width: var(--stroke, 1.1); stroke-linecap: round; stroke-dasharray: 1; animation: trace 1s ease-out both; }
    .star { fill: currentColor; stroke: none; }
    @keyframes trace { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  `,
})
export class NamelessFigureComponent {
  /** Cards in the order they were found. */
  readonly path = input.required<{ card_id: string }[]>();
  readonly total = input.required<number>();
  readonly radius = RADIUS;
  private readonly figure = computed(() => figureOf(this.path(), this.total()));
  readonly points = computed(() => this.figure().points);
  readonly lines = computed(() => this.figure().lines);
}
