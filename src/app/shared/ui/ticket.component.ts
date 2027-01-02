import { Component, input } from "@angular/core";

/** A half sun of engraved rays, for the foot of the stub. */
const RAYS = Array.from({ length: 25 }, (_, i) => -90 + i * 7.5);
const TEETH = Array.from({ length: 36 }, (_, i) => i * 10);

/** A travel ticket: a coloured stub with its name, and the paper where the page writes. Stamped with the day of today. */
@Component({
  selector: "arcana-ticket",
  standalone: true,
  host: { "[class]": "tone()" },
  template: `
    <div class="ticket">
      <div class="stub">
        <svg class="engraving" viewBox="-60 -60 120 120" aria-hidden="true">
          <circle r="44" /><circle r="39" /><path class="ray" d="M14-27A30 30 0 1 0 14 27A24 24 0 1 1 14-27Z" /><path class="ray" d="M14-11 16.5-2.5 25 0 16.5 2.5 14 11 11.5 2.5 3 0 11.5-2.5Z" />
          @for (deg of teeth; track deg) { <path [attr.transform]="'rotate(' + deg + ')'" d="M0-44V-50" /> }
        </svg>
        <p class="kind">{{ kind() }}</p>
        <svg class="engraving" viewBox="-85 -116 170 116" aria-hidden="true">
          @for (deg of rays; track deg) { <path class="ray" [attr.transform]="'rotate(' + deg + ')'" [attr.d]="$index % 2 ? 'M-2.5-58 0-84 2.5-58Z' : 'M-4-58 0-112 4-58Z'" /> }
          <circle r="54" /><circle r="49" /><circle r="32" /><circle r="28" />
          @for (deg of teeth; track deg) { <path [attr.transform]="'rotate(' + deg + ')'" d="M0-32V-40" /> }
        </svg>
      </div>
      <div class="sheet letter">
        <div class="post" aria-hidden="true">
          <span class="stamp"><img [src]="stamp()" alt="" /></span>
          <svg class="postmark" viewBox="-60 -60 120 120">
            <defs><path id="ticket-arc" d="M-40 0A40 40 0 0 1 40 0" /><path id="ticket-foot" d="M-47 0A47 47 0 0 0 47 0" /></defs>
            <circle r="56" /><circle r="52" /><circle r="33" />
            <text><textPath href="#ticket-arc" startOffset="50%">ARCANA</textPath></text>
            <text><textPath href="#ticket-foot" startOffset="50%">O SALÃO</textPath></text>
            <text class="day" y="-2">{{ day }}</text><text class="year" y="17">{{ year }}</text>
          </svg>
        </div>
        <ng-content />
      </div>
    </div>
  `,
  styleUrl: "./ticket.component.css",
})
export class TicketComponent {
  readonly kind = input.required<string>();
  /** Picture on the stamp. */
  readonly stamp = input.required<string>();
  readonly tone = input<"night" | "rust" | "wine">("night");
  readonly rays = RAYS;
  readonly teeth = TEETH;
  readonly day: string;
  readonly year: string;
  constructor() {
    const part = Object.fromEntries(new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).formatToParts().map(({ type, value }) => [type, value]));
    this.day = `${part["day"]} ${part["month"].replace(".", "").toUpperCase()}`;
    this.year = part["year"];
  }
}
