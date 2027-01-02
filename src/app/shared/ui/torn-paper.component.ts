import { Component, computed, input } from "@angular/core";
import { dice } from "../book/dice";

/** How deep the tear goes, in pixels. */
const DEPTH = 7;
/** The outline of a hand-torn sheet of any size: places in percentage, the depth of the tear in pixels. */
function tear(across: number, down: number, seed: number, inside = 0) {
  const roll = dice(seed), points: string[] = [];
  const edge = (n: number, at: (t: string, d: string, far: string) => string) => {
    let d = DEPTH / 2;
    for (let i = 1; i < n; i++) {
      d = Math.min(DEPTH, Math.max(0, d + (roll() - 0.5) * DEPTH * 0.9));
      const t = ((i / n) * 100).toFixed(1), deep = (d + inside).toFixed(1);
      points.push(at(`${t}%`, `${deep}px`, `calc(100% - ${deep}px)`));
    }
  };
  edge(across, (t, d) => `${t} ${d}`);
  edge(down, (t, _, far) => `${far} ${t}`);
  edge(across, (t, _, far) => `calc(100% - ${t}) ${far}`);
  edge(down, (t, d) => `${d} calc(100% - ${t})`);
  return `polygon(${points.join(",")})`;
}

/** The torn paper of the tables, for a page without 3D. It lies behind what its parent holds. */
@Component({
  selector: "arcana-torn-paper",
  standalone: true,
  template: `
    @if (under()) { <i class="under" [style.clip-path]="below()"></i> }
    <span><i class="fibre" [style.clip-path]="outer()"></i><i class="paper" [style.clip-path]="inner()"></i></span>
  `,
  styles: `
    :host { position: absolute; z-index: -1; inset: 0; pointer-events: none; }
    span, i { position: absolute; inset: 0; }
    span { filter: drop-shadow(0 2px 2px #0008) drop-shadow(-3px 7px 8px #0008); }
    .under { inset: 8px -7px -9px 7px; rotate: .8deg; background: url("/images/book/paper.webp") center / 400px, #7c1226; background-blend-mode: multiply; }
    .fibre { background: #fffaf0; }
    .paper { background: url("/images/book/paper.webp") center / 460px; }
  `,
  host: { "aria-hidden": "true" },
})
export class TornPaperComponent {
  /** Points of the tear on the long and on the tall side: more for a larger sheet. */
  readonly across = input(46);
  readonly down = input(56);
  readonly seed = input(31);
  /** A second sheet, wine, that shows below the first. */
  readonly under = input(false);
  readonly outer = computed(() => tear(this.across(), this.down(), this.seed()));
  readonly inner = computed(() => tear(this.across(), this.down(), this.seed(), 1.6));
  readonly below = computed(() => tear(this.across(), this.down(), this.seed() + 5));
}
