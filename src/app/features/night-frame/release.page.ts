import { Component, inject, signal } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { ApiError, errorText } from "../../core/api/arcana.service";
import { TicketComponent } from "../../shared/ui/ticket.component";
import { OrdersService, price, Review, ticketOf } from "./orders.service";

const moment = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" });

/** Where the seller lets the file go, after finding the payment in the bank. */
@Component({
  standalone: true,
  imports: [TicketComponent],
  template: `
    <section>
      <arcana-ticket class="pass" kind="Liberar" [tone]="order()?.status === 'released' ? 'night' : 'wine'" stamp="images/diary/key.webp">
        @if (order(); as o) {
          <h1>Pedido <em>{{ o.number }}</em></h1>
          <dl>
            <div><dt>Valor</dt><dd class="price">{{ price(o.price_cents) }}</dd></div>
            <div><dt>Identificador do Pix</dt><dd>{{ o.pix_id }}</dd></div>
            <div><dt>Quem comprou</dt><dd>{{ o.email }}</dd></div>
            <div><dt>Quadro</dt><dd>{{ o.title }}</dd></div>
            <div><dt>Pedido em</dt><dd>{{ when(o.created_at) }}</dd></div>
          </dl>
          @if (o.status === "refunded") {
            <p class="lead" role="status">Valor devolvido. O arquivo não pode mais ser baixado, e o próximo pedido deste e-mail espera sua aprovação.</p>
          } @else if (o.status === "held") {
            <p class="lead">Este e-mail já teve um pedido devolvido. O Pix só aparece para a pessoa se você aprovar.</p>
            <button type="button" class="button" [disabled]="busy()" (click)="approve()">{{ busy() ? "Aprovando…" : "Aprovar o pedido" }}</button>
          } @else if (o.status === "released") {
            <p class="lead" role="status">Arquivo liberado. O link foi para o e-mail de quem comprou.</p>
          } @else {
            <p class="lead">{{ o.status === "checking" ? "A pessoa avisou que pagou." : "A pessoa ainda não avisou que pagou." }} Libere só depois de ver o valor no extrato do banco.</p>
            <button type="button" class="button" [disabled]="busy()" (click)="release()">{{ busy() ? "Liberando…" : "Liberar o arquivo" }}</button>
          }
          @if (o.status === "released" || o.status === "checking") {
            @if (returning()) {
              <div class="back" role="group" aria-label="Devolução">
                <p>Faça antes a devolução no aplicativo do banco. Ao confirmar, o arquivo deixa de baixar na hora, e isso não pode ser desfeito.</p>
                <button type="button" class="plate" [disabled]="busy()" (click)="refund()">Já devolvi o Pix</button>
                <button type="button" class="text-link" (click)="returning.set(false)">Cancelar</button>
              </div>
            } @else {
              <p><button type="button" class="text-link" (click)="returning.set(true)">Registrar devolução</button></p>
            }
          }
        } @else if (lost()) {
          <h1>Pedido não <em>encontrado</em></h1>
          <p class="lead">Abra o link completo que chegou no seu e-mail.</p>
        } @else if (!error()) {
          <p class="lead" role="status">Procurando o pedido…</p>
        }
        @if (error()) { <p class="feedback error" role="alert">{{ error() }}</p> }
      </arcana-ticket>
    </section>
  `,
  styles: `
    section { max-width: 760px; margin: auto; padding: 40px 12px 60px; }
    h1 { max-width: 330px; margin: 0 0 20px; font-size: 41px; }
    dl { margin: 0; }
    dt { font: 700 14px/1.3 Cinzel, serif; color: #7c1226; }
    dd { margin: 0 0 12px; font-size: 20px; line-height: 1.25; font-weight: 600; overflow-wrap: anywhere; }
    .price { font: 700 35px/1.1 "Playfair Display", serif; color: #7c1226; }
    .back { margin-top: 18px; padding-top: 14px; border-top: 1px dashed #a87a35; }
    .back p { margin: 0 0 14px; font-size: 19px; font-weight: 600; }
    .back .text-link { margin-left: 20px; }
    .lead { font-size: 21px; font-weight: 600; }
  `,
})
export class ReleasePage {
  readonly price = price;
  readonly order = signal<Review | null>(null);
  readonly lost = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");
  /** The seller is about to say that the money went back. */
  readonly returning = signal(false);
  private readonly orders = inject(OrdersService);
  private readonly ticket = ticketOf(inject(ActivatedRoute).snapshot.fragment);
  readonly when = (seconds: number) => moment.format(new Date(seconds * 1000));

  constructor() {
    void this.ask(() => this.orders.review(this.ticket));
  }
  release() {
    return this.ask(() => this.orders.release(this.ticket));
  }
  approve() {
    return this.ask(() => this.orders.approve(this.ticket));
  }
  refund() {
    return this.ask(() => this.orders.refund(this.ticket));
  }
  private async ask(action: () => Promise<Review>) {
    if (this.busy()) return;
    if (!this.ticket.key) return this.lost.set(true);
    this.busy.set(true);
    this.error.set("");
    try {
      this.order.set(await action());
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) this.lost.set(true);
      else this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
