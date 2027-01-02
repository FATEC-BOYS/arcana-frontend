import { afterNextRender, Component, input, output, signal } from "@angular/core";
import { ApiError, errorText } from "../../core/api/arcana.service";
import { TicketComponent } from "../../shared/ui/ticket.component";
import { Desk, price, Review } from "./orders.service";

const moment = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" });

/** One order for who sells it: accepts, lets the file go after finding the payment, or writes down a refund. */
@Component({
  selector: "arcana-order-review",
  standalone: true,
  imports: [TicketComponent],
  template: `
    <arcana-ticket class="pass" kind="Pedido" [tone]="order()?.status === 'released' ? 'night' : 'wine'" stamp="images/diary/key.webp">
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
  `,
  styles: `
    :host { display: block; }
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
export class OrderReviewComponent {
  readonly desk = input.required<Desk>();
  /** The server asks for another way in, and says which. */
  readonly refused = output<string>();
  readonly price = price;
  readonly order = signal<Review | null>(null);
  readonly lost = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");
  /** The seller is about to say that the money went back. */
  readonly returning = signal(false);
  readonly when = (seconds: number) => moment.format(new Date(seconds * 1000));

  constructor() {
    afterNextRender(() => void this.ask((desk) => desk.review()));
  }
  release() {
    return this.ask((desk) => desk.release());
  }
  approve() {
    return this.ask((desk) => desk.approve());
  }
  refund() {
    return this.ask((desk) => desk.refund());
  }
  private async ask(action: (desk: Desk) => Promise<Review>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set("");
    try {
      this.order.set(await action(this.desk()));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) this.lost.set(true);
      else if (e instanceof ApiError && (e.detail === "admin_only" || e.detail === "admin_closed")) this.refused.emit(e.detail);
      else this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
