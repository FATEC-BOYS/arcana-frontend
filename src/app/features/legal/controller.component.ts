import { Component, inject } from "@angular/core";
import { LegalService } from "./legal.service";

/** Who answers for the Arcana, as the server tells it. */
@Component({
  selector: "arcana-controller",
  standalone: true,
  template: `
    @if (legal.facts(); as f) {
      @if (f.controller; as c) {
        <dl>
          <dt>Responsável</dt><dd>{{ c.name }}</dd>
          <dt>CPF ou CNPJ</dt><dd>{{ c.document }}</dd>
          <dt>Endereço</dt><dd>{{ c.address }}</dd>
          <dt>Contato</dt><dd><a [href]="'mailto:' + c.email">{{ c.email }}</a></dd>
        </dl>
      } @else {
        <p class="pending">A identificação de quem responde pelo Arcana ainda vai ser preenchida.</p>
      }
    } @else if (legal.error()) {
      <p class="pending" role="alert">Não conseguimos carregar estes dados agora. <button type="button" class="text-link" (click)="legal.load()">Tentar de novo</button></p>
    } @else {
      <p>Carregando os dados de contato…</p>
    }
  `,
  styleUrl: "./editorial.css",
  styles: `.text-link { padding: 0; color: #7c1226; font-size: inherit; }`,
})
export class ControllerComponent {
  readonly legal = inject(LegalService);
}
