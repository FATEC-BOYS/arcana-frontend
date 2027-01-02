import { afterNextRender, Component, ElementRef, inject, Injector, input, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { CaptchaComponent } from "../../shared/ui/captcha.component";
import { Offer, OrdersService, price } from "./orders.service";
import { PRINT, Recipe } from "./sky-press";

/** The file for the wall. Nothing is shown while the sale is closed. */
@Component({
  selector: "arcana-take-home",
  standalone: true,
  imports: [FormsModule, CaptchaComponent],
  template: `
    @if (offer(); as o) {
      <h2>Leve este céu</h2>
      @if (!recipe()) { <p class="hint">Escolha a data, a hora e a cidade para levar o seu.</p> }
      <div class="way">
        <svg viewBox="0 0 40 56" aria-hidden="true"><path d="M20 1 9 10M20 1 31 10" /><rect x="2" y="10" width="36" height="44" /><rect x="7" y="15" width="26" height="34" /><circle cx="20" cy="29" r="9" /><path d="M20 23 21.3 27.7 26 29 21.3 30.3 20 35 18.7 30.3 14 29 18.7 27.7ZM12 44H28" /></svg>
        <p><strong>Para a parede</strong><span>Arquivo de {{ print.label }}, em alta, para imprimir onde quiser.</span></p>
        <b>{{ price(o.price_cents) }}</b>
        @if (!buying()) { <button type="button" class="plate" [disabled]="!recipe() || busy()" (click)="start()">Quero o arquivo</button> }
      </div>
      @if (buying()) {
        <form #form="ngForm" (ngSubmit)="order()">
          <label for="order-email">E-mail que vai receber o arquivo</label>
          <input id="order-email" name="email" type="email" email required maxlength="254" autocomplete="email" [(ngModel)]="email" />
          <p class="small">Guardamos seu e-mail e os dados deste quadro para entregar o pedido. Você paga com Pix, e o arquivo é liberado em até {{ o.hours }} horas.</p>
          @if (siteKey) { <arcana-captcha [siteKey]="siteKey" action="order" (tokenChange)="captcha.set($event)" /> }
          <button class="button" [disabled]="!recipe() || busy() || form.invalid || (siteKey && !captcha())">{{ busy() ? "Aguarde…" : "Ir para o Pix" }}</button>
        </form>
      }
    }
    @if (error()) { <p class="feedback error" role="alert">{{ error() }}</p> }
  `,
  styles: `
    :host:has(h2) { display: block; margin-top: 26px; padding-top: 20px; border-top: 1px solid #a87a35; }
    h2 { margin: 0 0 4px; font: 700 27px/1.1 var(--title); }
    .hint { margin: 0; font-size: 18px; font-weight: 600; }
    .way { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 4px 16px; align-items: center; margin-top: 14px; padding: 16px 18px; background: #fffaf0b0; box-shadow: inset 0 0 0 1px #a87a3580, 0 2px 5px #0003; }
    .way svg { width: 40px; fill: none; stroke: #7c1226; stroke-width: 1.5; }
    .way p { margin: 0; line-height: 1.25; }
    .way strong { display: block; font: 700 18px/1.3 Cinzel, serif; color: #7c1226; }
    .way span { font-size: 18px; font-weight: 600; }
    .way b { font: 700 23px/1 "Playfair Display", serif; color: #7c1226; white-space: nowrap; }
    .way .plate { grid-column: 2 / -1; justify-self: start; margin: 9px 4px 4px; }
    .plate:disabled { opacity: .55; cursor: default; }
    form { margin-top: 12px; }
    form input { width: 100%; }
    form .small { margin: 4px 0 0; font-weight: 600; }
    form .button { align-self: center; }
  `,
})
export class TakeHomeComponent {
  readonly recipe = input.required<Recipe | null>();
  readonly price = price;
  readonly print = PRINT;
  readonly offer = signal<Offer | null>(null);
  readonly buying = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");
  readonly captcha = signal("");
  readonly siteKey = window.ARCANA_CONFIG?.turnstileSiteKey || "";
  private readonly api = inject(ArcanaService);
  private readonly orders = inject(OrdersService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  email = "";

  constructor() {
    // Without an open sale the page only shows the preview.
    this.orders.offer().then((o) => this.offer.set(o.available ? o : null), (e) => console.warn("The offer could not be loaded", e));
  }
  start() {
    this.email ||= this.api.user()?.email ?? "";
    this.buying.set(true);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLInputElement>("#order-email")?.focus(), { injector: this.injector });
  }
  async order() {
    const recipe = this.recipe();
    if (this.busy() || !recipe) return;
    this.busy.set(true);
    this.error.set("");
    try {
      const { id, key } = await this.orders.create(this.email.trim(), recipe, this.captcha());
      await this.router.navigate(["/ceu/pedido"], { fragment: `${id}.${key}` });
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
