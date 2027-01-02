import { Component, inject, input, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { CaptchaComponent } from "../../shared/ui/captcha.component";
import { Offer, OrdersService, price } from "./orders.service";
import { handOver, PRINT, Recipe, SkyPress } from "./sky-press";

/** The two ways to take a sky home: a picture for the phone, and the file for the wall. */
@Component({
  selector: "arcana-take-home",
  standalone: true,
  imports: [FormsModule, CaptchaComponent],
  template: `
    <h2>Leve este céu</h2>
    @if (!recipe()) { <p class="hint">Escolha a data, a hora e a cidade para levar o seu.</p> }
    <div class="way">
      <svg viewBox="0 0 40 56" aria-hidden="true"><rect x="5" y="2" width="30" height="52" rx="5" /><rect x="10" y="10" width="20" height="28" /><path d="M20 15 21.6 22.4 29 24 21.6 25.6 20 33 18.4 25.6 11 24 18.4 22.4Z" /><path d="M16 46H24" /></svg>
      <p><strong>Para o celular</strong><span>Imagem em pé, pronta para postar.</span></p>
      <b>Grátis</b>
      <button type="button" class="plate" [disabled]="!recipe() || busy()" (click)="keep()">{{ busy() === "story" ? "Preparando…" : "Guardar imagem" }}</button>
    </div>
    @if (offer(); as o) {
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
          <button class="button" [disabled]="!recipe() || busy() || form.invalid || (siteKey && !captcha())">{{ busy() === "order" ? "Aguarde…" : "Ir para o Pix" }}</button>
        </form>
      }
    }
    @if (error()) { <p class="feedback error" role="alert">{{ error() }}</p> }
  `,
  styles: `
    :host { display: block; margin-top: 26px; padding-top: 20px; border-top: 1px solid #a87a35; }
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
  readonly busy = signal<"" | "story" | "order">("");
  readonly error = signal("");
  readonly captcha = signal("");
  readonly siteKey = window.ARCANA_CONFIG?.turnstileSiteKey || "";
  private readonly api = inject(ArcanaService);
  private readonly orders = inject(OrdersService);
  private readonly press = inject(SkyPress);
  private readonly router = inject(Router);
  email = "";

  constructor() {
    // Without an open sale the page only gives the picture away.
    this.orders.offer().then((o) => this.offer.set(o.available ? o : null), (e) => console.warn("The offer could not be loaded", e));
  }
  start() {
    this.email ||= this.api.user()?.email ?? "";
    this.buying.set(true);
  }
  private async perform(name: "story" | "order", action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(name);
    this.error.set("");
    try {
      await action();
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set("");
    }
  }
  keep() {
    return this.perform("story", async () => {
      const recipe = this.recipe();
      if (recipe) await handOver(await this.press.story(recipe), `arcana-ceu-${recipe.date}.jpg`);
    });
  }
  order() {
    return this.perform("order", async () => {
      const recipe = this.recipe();
      if (!recipe) return;
      const { id, key } = await this.orders.create(this.email.trim(), recipe, this.captcha());
      await this.router.navigate(["/ceu/pedido"], { fragment: `${id}.${key}` });
    });
  }
}
