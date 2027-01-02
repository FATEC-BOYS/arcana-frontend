import { Component, computed, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { UsageService } from "../../core/usage/usage.service";

/** Above this the stars would be a crowd: the number says it better. */
const MOST = 7;

/** The readings of today: one star for each, that lights up when it is used. */
@Component({
  selector: "arcana-daily-stars",
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (usage.reading(); as r) {
      <button type="button" popovertarget="daily-stars" [attr.aria-label]="'Consultas de hoje: ' + r.used + ' de ' + r.limit">
        @for (used of stars(); track $index) {
          <svg viewBox="-11 -11 22 22" aria-hidden="true" [class.used]="used"><path d="M0-10 2.4-2.4 10 0 2.4 2.4 0 10-2.4 2.4-10 0-2.4-2.4Z" /></svg>
        } @empty { <span aria-hidden="true">{{ r.used }} de {{ r.limit }}</span> }
      </button>
      <div id="daily-stars" popover #note>
        <p><b>{{ r.used }} de {{ r.limit }}</b> {{ r.limit === 1 ? "consulta" : "consultas" }} de hoje</p>
        <p>{{ usage.spent() ? "Elas voltam" : "Renovam" }} {{ usage.renews() }}.</p>
        <p class="more">As perguntas dentro de uma leitura não gastam estrelas.</p>
        @if (usage.spent()) { <a class="text-link" routerLink="/app/diario" (click)="note.hidePopover()">Abrir meu diário</a> }
      </div>
    }
  `,
  styles: `
    button { display: flex; align-items: center; gap: 5px; min-height: 44px; padding: 0 6px; border: 0; background: none; color: #f0dcbc; font: 700 15px/1.1 Cinzel, serif; white-space: nowrap; cursor: pointer; }
    svg { width: 17px; height: 17px; overflow: visible; fill: #0000; stroke: #b08a4a; stroke-width: 1.5; stroke-linejoin: round; transition: fill .5s, stroke .5s; }
    .used { fill: #d8ab5c; stroke: #d8ab5c; }
    button:hover svg { stroke: #ffcf7a; }
    :focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
    [popover] { position: fixed; inset: calc(var(--bar) + 10px) 20px auto auto; box-sizing: border-box; width: min(320px, calc(100vw - 32px)); margin: 0; padding: 18px 22px; border: 1px solid #a87a35; background: #f4e9d3; color: #3d1420; box-shadow: 0 10px 26px #000a; font: 600 20px/1.35 var(--body); }
    [popover] p { margin: 0; }
    [popover] b { font: 700 22px/1.2 Cinzel, serif; color: var(--wine); }
    [popover] .more { margin: 10px 0; padding-top: 10px; border-top: 1px solid #a87a3566; font-size: 18px; }
    @media (max-width: 480px) { button { gap: 3px; padding: 0 2px; } svg { width: 14px; height: 14px; } }
    @media (prefers-reduced-motion: reduce) { svg { transition: none; } }
  `,
})
export class DailyStarsComponent {
  readonly usage = inject(UsageService);
  readonly stars = computed(() => {
    const r = this.usage.reading();
    return r && r.limit <= MOST ? Array.from({ length: r.limit }, (_, i) => i < r.used) : [];
  });
}
