import { Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { BrowserService } from "./browser.service";
import { KEPT } from "./storage.list";

/** What stays in the browser, and the choices about it. */
@Component({
  selector: "arcana-storage-text",
  standalone: true,
  imports: [RouterLink],
  template: `
    <section id="resumo"><h2>O essencial</h2>
      <p>O Arcana <strong>não usa cookies próprios</strong>, nem cookies de anúncio ou de rastreamento. Por isso não mostramos aquele aviso pedindo para aceitar: não há nada opcional esperando o seu sim.</p>
      <p>Para funcionar, o site guarda algumas coisas no seu navegador. Elas não servem para seguir você em outros sites.</p>
    </section>
    <section id="preferencias"><h2>Suas preferências</h2>
      <label class="choice"><input type="checkbox" [checked]="browser.counted()" [disabled]="browser.asked" (change)="browser.count($any($event.target).checked)" /> <span>Contar minha visita, uma vez por dia e sem dizer quem sou</span></label>
      @if (browser.asked) { <p>Seu navegador pede para não ser acompanhado, e respeitamos: sua visita não é contada.</p> }
      <p><button type="button" class="plate" (click)="browser.erase()">Apagar o que está neste navegador</button></p>
      @if (browser.erased()) { <p role="status">Pronto. Apagamos a carta da noite, quem recebe você e a data da visita. Sua conta continua aberta.</p> }
      @else { <p>Isso apaga a carta da noite, quem recebe você e a data da visita. Não apaga a sua conta: para isso, vá a <a routerLink="/app/conta">Minha conta</a>.</p> }
    </section>
    <section id="lista"><h2>Tudo o que fica no navegador</h2>
      <ul class="slips">
        @for (k of kept; track k.key) {
          <li><h3>{{ k.name }}</h3>
            <dl><dt>Tipo</dt><dd>{{ k.kind }}</dd><dt>O quê</dt><dd>{{ k.what }}</dd><dt>Para quê</dt><dd>{{ k.why }}</dd><dt>Até quando</dt><dd>{{ k.until }}</dd><dt>Nome técnico</dt><dd>{{ k.key }}, em {{ k.where }}</dd></dl>
          </li>
        }
      </ul>
    </section>
    <section id="robos"><h2>A verificação contra robôs</h2>
      <p>No cadastro, na entrada, na recuperação de senha e na compra, usamos o <strong>Cloudflare Turnstile</strong>. Ele só carrega nessas telas, é essencial para a segurança e recebe sinais técnicos do seu navegador. O que ele faz com esses sinais está no <a href="https://www.cloudflare.com/turnstile-privacy-policy/" target="_blank" rel="noopener">aviso de privacidade da Cloudflare</a>.</p>
    </section>
    <section id="cache"><h2>Cópias temporárias</h2>
      <p>O navegador pode guardar imagens, letras e o código do site para abrir mais rápido. Isso é igual para todo mundo e não tem nada seu.</p>
      <p>Já as respostas do servidor, como conta, leituras, pedidos e arquivos, saem com a ordem de <strong>não serem guardadas</strong> por navegadores nem por servidores no caminho.</p>
    </section>
  `,
  styleUrl: "./editorial.css",
  styles: `
    .choice { display: flex; align-items: center; gap: 12px; margin: 0 0 14px; font: inherit; color: inherit; cursor: pointer; }
    .choice input { border-color: #7c1226; }
    .choice input::before { background: #7c1226; }
    .plate { white-space: normal; }
  `,
})
export class StorageTextComponent {
  readonly browser = inject(BrowserService);
  readonly kept = KEPT;
}
