import { Component, computed, inject } from "@angular/core";
import { Router, RouterLink, RouterLinkActive } from "@angular/router";
import { ArcanaService } from "../../core/api/arcana.service";
import { SignOutService } from "../../core/auth/sign-out.service";
import { DailyStarsComponent } from "./daily-stars.component";
import { PlaceMenuComponent, wayBack } from "./place-menu.component";

const DOOR = "/entrar";
const CARDS = { name: "As cartas", path: "/biblioteca" }, SKY = { name: "Quadro do céu", path: "/ceu" };
const OWN = [{ name: "Meu diário", path: "/app/diario" }, { name: "Nova leitura", path: "/app/leitura" }, CARDS, SKY];
const VISITOR = [{ name: "O salão", path: "/ritual" }, CARDS, SKY, { name: "Entrar", path: DOOR }];

/** The same bar on every screen: where the person can go, the menu and the way out. */
@Component({
  selector: "arcana-top-bar",
  standalone: true,
  imports: [RouterLink, RouterLinkActive, DailyStarsComponent, PlaceMenuComponent],
  template: `
    <a class="wordmark" routerLink="/" aria-label="Arcana, início">Arcana</a>
    <nav aria-label="Principal">
      @for (place of places(); track place.path) {
        <a [routerLink]="place.path" [queryParams]="place.path === door ? back() : null" routerLinkActive="here" ariaCurrentWhenActive="page">{{ place.name }}</a>
      }
    </nav>
    <ng-content />
    @if (api.signedIn()) {
      <arcana-daily-stars />
      <button type="button" class="leave" [disabled]="exit.busy()" (click)="exit.leave()">{{ exit.busy() ? "Saindo…" : "Sair" }}</button>
    }
    <arcana-place-menu />
    @if (exit.error()) { <p role="alert">{{ exit.error() }}</p> }
  `,
  styles: `
    :host { position: relative; z-index: 12; box-sizing: border-box; display: flex; align-items: center; gap: 26px; height: var(--bar); padding: 0 24px; background: linear-gradient(#1c0a10, #0f0508); box-shadow: inset 0 -1px #c9963f, inset 0 -4px #0f0508, inset 0 -5px #c9963f55, 0 6px 16px #0009; }
    nav { display: flex; gap: 24px; margin-right: auto; }
    nav a { padding: 8px 0; color: #f0dcbc; font: 700 15px/1.1 Cinzel, serif; text-decoration: none; white-space: nowrap; transition: color .2s; }
    nav a:hover, nav .here { color: #ffcf7a; }
    nav .here { text-decoration: underline; text-decoration-color: var(--gold); text-decoration-thickness: 2px; text-underline-offset: 7px; }
    .leave { padding: 8px 4px; border: 0; background: none; color: #f0dcbc; font: 700 15px/1.1 Cinzel, serif; cursor: pointer; }
    .leave:hover { color: #ffcf7a; }
    :focus-visible { outline: 2px solid var(--focus); outline-offset: 4px; }
    p { position: absolute; right: 24px; top: 100%; margin: 8px 0 0; padding: 10px 16px; background: #4a0a16; color: #ffe0dc; font-size: 17px; }
    @media (max-width: 1020px) { nav { display: none; } .wordmark { margin-right: auto; } :host { gap: 18px; padding: 0 16px; } }
    /* The menu has the way out too. */
    @media (max-width: 480px) { .leave { display: none; } :host { gap: 8px; padding: 0 12px; } }
  `,
})
export class TopBarComponent {
  readonly api = inject(ArcanaService);
  readonly places = computed(() => (this.api.signedIn() ? OWN : VISITOR));
  readonly exit = inject(SignOutService);
  readonly door = DOOR;
  private readonly router = inject(Router);
  back() {
    return wayBack(this.router.url);
  }
}
