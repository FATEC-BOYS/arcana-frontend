import { Component, computed, input } from "@angular/core";
import { majorIndex } from "../cards/card-ranks";

const RADIUS = 88;
const round = (n: number) => Math.round(n * 10) / 10;

/**
 * The drawing of the nameless card. Each major arcana has a fixed place in the circle and a line
 * joins them in the order of the nights, so two people only get the same figure by walking the
 * same path.
 */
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
  readonly points = computed(() =>
    this.path().map(({ card_id }) => {
      const angle = (majorIndex(card_id) / this.total()) * Math.PI * 2 - Math.PI / 2;
      return { x: round(RADIUS * Math.cos(angle)), y: round(RADIUS * Math.sin(angle)) };
    }),
  );
  /** Curves pulled towards the centre: neighbours draw petals, opposites draw almost straight lines. */
  readonly lines = computed(() =>
    this.points().slice(1).map((p, i) => {
      const from = this.points()[i];
      const pull = ({ x, y }: { x: number; y: number }) => `${round(x * 0.35)} ${round(y * 0.35)}`;
      return `M${from.x} ${from.y}C${pull(from)} ${pull(p)} ${p.x} ${p.y}`;
    }),
  );
}
