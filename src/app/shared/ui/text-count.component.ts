import { Component, computed, input } from "@angular/core";

/** Largest question the API accepts. */
export const QUESTION_MAX = 500;
/** From here on, who cannot see the count is told how much is left. */
const CLOSE = 50;

@Component({
  selector: "arcana-text-count",
  standalone: true,
  template: `<span aria-hidden="true" [class.full]="!left()">{{ used() }}/{{ max() }}</span>
    <span class="sr" role="status">{{ left() <= close ? "Restam " + left() + " caracteres" : "" }}</span>`,
  styles: `
    :host { display: block; position: relative; text-align: right; font-size: 17px; line-height: 1.2; font-variant-numeric: lining-nums tabular-nums; }
    .full { font-weight: 700; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  `,
})
export class TextCountComponent {
  readonly used = input.required<number>();
  readonly max = input(QUESTION_MAX);
  readonly left = computed(() => Math.max(0, this.max() - this.used()));
  readonly close = CLOSE;
}
