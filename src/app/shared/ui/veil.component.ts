import { Component, computed, input } from "@angular/core";
import { numeralOf } from "../cards/card-ranks";

/** One star for each major arcana, from the Fool at the top of the dial. */
const ARCANA = 22;
const turn = (i: number) => (i * 360) / ARCANA;
const STARS = Array.from({ length: ARCANA }, (_, i) => ({ turn: turn(i), name: numeralOf(`major-${i}`) }));
const DOTS = Array.from({ length: ARCANA * 4 }, (_, i) => turn(i / 4));
/** Dust in the light of the candles, always in the same places. */
const DUST = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 41 + 7) % 100,
  top: (i * 29 + 11) % 94,
  size: 4 + ((i * 7) % 10),
  delay: -((i * 1.7) % 6),
}));

/** What is seen while the things of a screen arrive: the dial fills as each one really does. */
@Component({
  selector: "arcana-veil",
  standalone: true,
  host: {
    role: "progressbar",
    "aria-valuemin": "0",
    "aria-valuemax": "100",
    "aria-label": "Preparando a tela",
    "[attr.aria-valuenow]": "percent()",
    "[style.--done]": "done()",
  },
  template: `
    <div class="far"></div>
    @for (d of dust; track $index) { <i class="dust" [style]="{ left: d.left + '%', top: d.top + '%', width: d.size + 'px', 'animation-delay': d.delay + 's' }"></i> }
    <svg class="dial" viewBox="-500 -500 1000 1000" aria-hidden="true">
      <defs>
        <linearGradient id="veil-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c9" /><stop offset=".5" stop-color="#dba557" /><stop offset="1" stop-color="#8f5a24" /></linearGradient>
        <path id="veil-star" d="M0-17 3.4-3.4 17 0 3.4 3.4 0 17-3.4 3.4-17 0-3.4-3.4Z" />
      </defs>
      <g class="lines">
        <circle r="462" /><circle r="455" opacity=".5" /><circle r="352" opacity=".55" /><circle r="250" stroke-dasharray="2 9" />
        <g class="wander"><ellipse rx="610" ry="300" /><circle class="full" cx="610" r="6" /><circle class="full" cx="-431" cy="-212" r="4" /></g>
        <g class="wander back"><ellipse rx="560" ry="410" /><circle class="full" cy="-410" r="5" /><circle cx="396" cy="290" r="15" /></g>
        <path d="M-760 0H-300M300 0H760M0-352V-250M0 250V352" opacity=".7" />
        <circle class="full" cx="-462" r="5" /><circle class="full" cx="462" r="5" />
        @for (at of dots; track at) { <circle class="full" cy="-437" r="1.8" [attr.transform]="'rotate(' + at + ')'" /> }
      </g>
      @for (s of stars; track s.turn; let i = $index) {
        <g class="star" [class.lit]="done() * stars.length > i" [attr.transform]="'rotate(' + s.turn + ')'">
          <use href="#veil-star" y="-404" /><text y="-366">{{ s.name }}</text>
        </g>
      }
      <g class="hand">
        <path d="M0-392 7-330 24-312 7-296 4-262 8-252 4-242 2-130H-2L-4-242-8-252-4-262-7-296-24-312-7-330Z" /><circle cy="-312" r="6" fill="#3a0a14" />
      </g>
    </svg>
    <div class="name" aria-hidden="true">
      <p class="hello">{{ hello() }}</p>
      <p class="word">Arcana</p>
      @if (title()) { <p class="title">{{ title() }}</p> }
    </div>
    <div class="foot" aria-hidden="true">
      <p>{{ doing() }} <b>{{ percent() }}%</b></p>
      <div class="bar"><i></i></div>
    </div>
  `,
  styleUrl: "./veil.component.css",
})
export class VeilComponent {
  /** How much has already arrived, from 0 to 1. */
  readonly done = input.required<number>();
  /** Name of the screen being opened. */
  readonly title = input("");
  readonly hello = input("Eu estava esperando por você");
  readonly doing = input("Preparando a mesa…");
  readonly percent = computed(() => Math.round(this.done() * 100));
  readonly stars = STARS;
  readonly dots = DOTS;
  readonly dust = DUST;
}
