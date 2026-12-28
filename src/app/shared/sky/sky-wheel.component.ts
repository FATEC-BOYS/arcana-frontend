import { Component, computed, input } from "@angular/core";
import { ChartData } from "../../core/api/models";
import { longitudeOf, planetSymbol, signSymbols } from "./zodiac";

const R = { out: 292, band: 236, planet: 186, core: 128 };
/** Closest two symbols may sit on the ring, in degrees. */
const GAP = 13;
const at = (angle: number, r: number) => {
  const t = (angle * Math.PI) / 180;
  return { x: 300 + r * Math.cos(t), y: 300 - r * Math.sin(t) };
};

/** The zodiac with the planets of a calculated chart; the ascendant, when known, sits on the left. */
@Component({
  selector: "arcana-sky-wheel",
  standalone: true,
  template: `<svg viewBox="0 0 600 600">
    <defs>
      <radialGradient id="sky"><stop offset="0" stop-color="#26306e" /><stop offset="1" stop-color="#080a22" /></radialGradient>
      <linearGradient id="gold" x2="1" y2="1"><stop stop-color="#fff0c2" /><stop offset=".5" stop-color="#d79a45" /><stop offset="1" stop-color="#ffe2a0" /></linearGradient>
    </defs>
    <circle class="sky" cx="300" cy="300" [attr.r]="r.out" />
    <circle class="band" cx="300" cy="300" [attr.r]="(r.out + r.band) / 2" [attr.stroke-width]="r.out - r.band" />
    @for (ring of [r.out, r.out - 6, r.band, r.core]; track ring) { <circle class="line" cx="300" cy="300" [attr.r]="ring" /> }
    @for (s of signs(); track $index) {
      <line class="line" [attr.x1]="s.from.x" [attr.y1]="s.from.y" [attr.x2]="s.to.x" [attr.y2]="s.to.y" />
      <text class="sign" [attr.x]="s.label.x" [attr.y]="s.label.y">{{ s.symbol }}</text>
    }
    @if (horizon(); as h) { <line class="horizon" [attr.x1]="h.a.x" [attr.y1]="h.a.y" [attr.x2]="h.b.x" [attr.y2]="h.b.y" /> }
    @for (p of planets(); track p.key) {
      <g [class.lit]="p.key === lit()">
        <line class="ray" [attr.x1]="p.tip.x" [attr.y1]="p.tip.y" [attr.x2]="p.spot.x" [attr.y2]="p.spot.y" />
        <circle class="disc" [attr.cx]="p.spot.x" [attr.cy]="p.spot.y" r="20" />
        <text class="planet" [attr.x]="p.spot.x" [attr.y]="p.spot.y">{{ p.symbol }}</text>
      </g>
    }
    <text class="heart" x="300" y="300">{{ centre() }}</text>
  </svg>`,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 0 26px #ffd98a55) drop-shadow(0 14px 26px #000a); }
    .sky { fill: url(#sky); }
    .band { fill: none; stroke: #5b0d1fe6; }
    .line { fill: none; stroke: url(#gold); stroke-width: 1.8; }
    .horizon { stroke: #ffe6b0; stroke-width: 2; stroke-dasharray: 3 7; }
    text { text-anchor: middle; dominant-baseline: central; font-family: "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols", "Noto Sans Symbols 2", "DejaVu Sans", sans-serif; }
    .sign { font-size: 31px; fill: #ffe6b0; }
    .planet { font-size: 26px; fill: #ffe9bd; }
    .disc { fill: #14183f; stroke: #e9bd72; stroke-width: 1.5; }
    .ray { stroke: #e9bd72; stroke-width: 1.4; opacity: .7; }
    g { transition: opacity .5s; }
    .disc { transition: fill .5s, r .5s; }
    .lit .disc { fill: #a3182f; r: 28px; filter: drop-shadow(0 0 12px #ffd98a); }
    .lit .planet { font-size: 34px; }
    .heart { font-size: 92px; fill: url(#gold); }
  `,
})
export class SkyWheelComponent {
  readonly data = input.required<ChartData>();
  /** Key of the planet being talked about. */
  readonly lit = input("");
  readonly r = R;
  private readonly start = computed(() => {
    const ascendant = this.data().ascendant;
    return 180 - (ascendant ? longitudeOf(ascendant) : 0);
  });
  readonly horizon = computed(() => (this.data().ascendant ? { a: at(180, R.band), b: at(0, R.band) } : null));
  readonly centre = computed(() => (this.lit() ? planetSymbol(this.lit()) : "✦"));
  readonly signs = computed(() =>
    signSymbols.map((symbol, i) => {
      const angle = this.start() + i * 30;
      return { symbol, from: at(angle, R.band), to: at(angle, R.out), label: at(angle + 15, (R.band + R.out) / 2 - 2) };
    }),
  );
  readonly planets = computed(() => {
    const items = Object.entries(this.data().planets)
      .map(([key, planet]) => ({ key, symbol: planetSymbol(key), real: longitudeOf(planet), angle: longitudeOf(planet) }))
      .sort((a, b) => a.real - b.real);
    // Neighbours push each other apart until every symbol is readable; the ray still marks the real degree.
    for (let pass = 0; pass < 40; pass++) {
      items.forEach((item, i) => {
        const next = items[(i + 1) % items.length];
        const gap = next.angle - item.angle + (i + 1 === items.length ? 360 : 0);
        if (item === next || gap >= GAP) return;
        item.angle -= (GAP - gap) / 2;
        next.angle += (GAP - gap) / 2;
      });
    }
    return items.map((p) => ({ ...p, tip: at(this.start() + p.real, R.band), spot: at(this.start() + p.angle, R.planet) }));
  });
}
