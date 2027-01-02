import { Component, inject } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { TicketComponent } from "./ticket.component";

/** An address that leads nowhere. */
@Component({
  standalone: true,
  imports: [RouterLink, TicketComponent],
  template: `
    <arcana-ticket kind="Sem destino" tone="night" stamp="images/diary/butterfly-side.webp">
      <h1>{{ data["title"] }}</h1>
      <p class="lead">{{ data["subtitle"] }}</p>
      <p>{{ data["description"] }}</p>
      <a class="button" routerLink="/">Voltar ao início</a>
    </arcana-ticket>
  `,
  styles: `
    arcana-ticket { width: min(720px, 100% - 24px); margin: 60px auto; }
    h1 { max-width: 340px; margin: 0 0 14px; font-size: 41px; }
    .lead { font-weight: 600; }
    .button { margin-top: 26px; }
    @media (max-width: 760px) { h1 { max-width: 210px; font-size: 26px; } }
  `,
})
export class PendingPage {
  readonly data = inject(ActivatedRoute).snapshot.data;
}
