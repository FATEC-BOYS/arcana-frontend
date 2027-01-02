import { afterNextRender, Component, inject, input } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { TornPaperComponent } from "../../shared/ui/torn-paper.component";
import { LegalService } from "./legal.service";

/** A long page to read, on the paper of the diary, with its parts on a slip at the side. */
@Component({
  selector: "arcana-editorial",
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TornPaperComponent],
  template: `
    <div class="spread">
      <aside>
        <nav aria-label="Páginas sobre o Arcana">
          @for (p of pages; track p.path) { <a [routerLink]="p.path" routerLinkActive="here" ariaCurrentWhenActive="page">{{ p.name }}</a> }
        </nav>
        <nav class="parts" aria-label="Nesta página">
          <arcana-torn-paper [across]="18" [down]="26" [seed]="12" />
          <h2>Nesta página</h2>
          <ol>@for (s of parts(); track s[0]) { <li><a [routerLink]="[]" [fragment]="s[0]">{{ s[1] }}</a></li> }</ol>
        </nav>
      </aside>
      <article>
        <arcana-torn-paper [across]="60" [down]="240" [seed]="23" [under]="true" />
        <i class="tape" aria-hidden="true"></i>
        <img class="sticker" [src]="sticker()" alt="" />
        @if (legal.facts() && !legal.facts()!.controller) { <p class="draft" role="note">Rascunho em revisão. Falta identificar quem responde pelo Arcana.</p> }
        <header><h1>{{ name() }}</h1><p class="lead">{{ lead() }}</p><p class="edition">{{ edition() }}</p></header>
        <ng-content />
      </article>
    </div>
  `,
  styles: `
    :host { display: block; overflow-x: clip; }
    .spread { display: grid; grid-template-columns: 250px minmax(0, 780px); justify-content: center; align-items: start; gap: 46px; padding: 34px 30px 70px; }
    aside { position: sticky; top: 24px; display: grid; gap: 24px; }
    aside nav { position: relative; display: grid; gap: 2px; }
    aside nav:first-child a { padding: 7px 0; color: #ffe6b0; font: 700 18px/1.3 Cinzel, serif; text-decoration: none; }
    aside nav:first-child :is(a:hover, .here) { text-decoration: underline; text-underline-offset: 6px; text-decoration-thickness: 1px; }
    .parts { z-index: 0; padding: 24px 24px 20px; rotate: -.8deg; }
    .parts h2 { margin: 0 0 8px; font: 700 16px/1.3 Cinzel, serif; color: #7c1226; text-shadow: none; }
    ol { margin: 0; padding: 0; list-style: none; }
    li a { display: block; padding: 5px 0; color: #3b1a16; font-size: 18px; line-height: 1.2; font-weight: 600; text-decoration: none; }
    li a:hover { color: #7c1226; text-decoration: underline; text-underline-offset: 4px; }
    article { position: relative; z-index: 0; min-width: 0; padding: 54px 62px 58px; }
    .tape { position: absolute; top: -9px; left: 46%; width: 112px; height: 27px; rotate: -2.5deg; background: repeating-linear-gradient(90deg, #a5182fd0 0 7px, #fff3d8b0 7px 14px); }
    .sticker { position: absolute; right: 30px; top: 26px; width: 92px; rotate: 9deg; filter: drop-shadow(-2px 4px 4px #0006); pointer-events: none; }
    header { margin-bottom: 30px; padding: 0 110px 22px 0; border-bottom: 1px solid #a87a35; }
    h1 { margin: 0 0 8px; font-size: 42px; line-height: 1.1; color: #7c1226; text-shadow: none; }
    .lead { margin: 0; font: 400 24px/1.4 var(--hand); color: #5a1420; }
    .edition { margin: 12px 0 0; font-size: 17px; font-weight: 600; color: #6e4b38; }
    .draft { margin: 0 100px 20px 0; padding: 10px 16px; background: #7c1226; color: #ffe6b0; font-size: 18px; line-height: 1.3; font-weight: 700; }
    @media (max-width: 960px) {
      .spread { grid-template-columns: minmax(0, 780px); gap: 20px; padding: 18px 10px 54px; }
      aside { position: static; gap: 10px; }
      aside nav:first-child { display: flex; flex-wrap: wrap; gap: 0 24px; padding: 0 8px; }
      aside .parts { display: none; }
      article { padding: 40px 26px 42px; }
      header { padding-right: 74px; }
      .sticker { right: 14px; top: 22px; width: 70px; }
      h1 { font-size: 32px; }
      .lead { font-size: 20px; }
      .draft { margin-right: 74px; }
    }
  `,
})
export class EditorialComponent {
  readonly legal = inject(LegalService);
  readonly name = input.required<string>();
  readonly lead = input.required<string>();
  readonly edition = input.required<string>();
  readonly sticker = input.required<string>();
  readonly parts = input.required<[string, string][]>();
  readonly pages = [{ name: "Termos", path: "/termos" }, { name: "Privacidade", path: "/privacidade" }, { name: "Cookies e navegador", path: "/cookies" }];

  constructor() {
    afterNextRender(() => void this.legal.load());
  }
}
