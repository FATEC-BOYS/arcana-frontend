import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

/** The small print at the foot of every page. */
@Component({
  selector: "arcana-fine",
  standalone: true,
  imports: [RouterLink],
  template: `<span>Entretenimento e reflexão.</span> <a routerLink="/termos">Termos</a> <a routerLink="/privacidade">Privacidade</a> <a routerLink="/cookies">Cookies</a>`,
  styles: `
    :host { display: inline-flex; flex-wrap: wrap; justify-content: center; gap: 0 16px; }
    a { pointer-events: auto; color: inherit; text-underline-offset: 4px; text-decoration-thickness: 1px; }
    /* On a phone that lies down they would cover what the book asks for. The menu has them too. */
    @media (max-height: 520px) { a { display: none; } }
  `,
})
export class FineComponent {}
