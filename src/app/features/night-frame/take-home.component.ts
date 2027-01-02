import { Component, computed, ElementRef, inject, input, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { CaptchaComponent } from "../../shared/ui/captcha.component";
import { TicketComponent } from "../../shared/ui/ticket.component";
import { Offer, OrdersService, price } from "./orders.service";
import { SkyPreviewComponent } from "./sky-preview.component";
import { ARTS, PALETTES, Recipe } from "./sky-press";

const long = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" });

/** The file for the wall: the person reads everything once more before paying. Nothing is shown while the sale is closed. */
@Component({
  selector: "arcana-take-home",
  standalone: true,
  imports: [FormsModule, RouterLink, CaptchaComponent, TicketComponent],
  template: `
    @if (offer(); as o) {
      <div class="way">
        <svg viewBox="0 0 40 56" aria-hidden="true"><path d="M20 1 9 10M20 1 31 10" /><rect x="2" y="10" width="36" height="44" /><rect x="7" y="15" width="26" height="34" /><circle cx="20" cy="29" r="9" /><path d="M20 23 21.3 27.7 26 29 21.3 30.3 20 35 18.7 30.3 14 29 18.7 27.7ZM12 44H28" /></svg>
        <p><strong>Para a parede</strong><span>A4 e A3 em alta, em PDF e PNG, e uma versão para o story.</span></p>
        <b>{{ price(o.price_cents) }}</b>
      </div>
    }
    <dialog #dialog aria-labelledby="check-title" (close)="buying.set(false)">
      @if (buying() && offer(); as o) {
        @if (recipe(); as r) {
          <div class="check">
            <div class="wall"><div class="frame" [attr.aria-busy]="!seen()">@if (preview().picture(); as src) { <img [src]="src" alt="Prévia do quadro, com a marca d'água do Arcana" /> }</div>
              @if (preview().error()) { <p class="feedback error" role="alert">{{ preview().error() }} <button type="button" class="text-link" (click)="preview().retry()">Tentar de novo</button></p> }
            </div>
            <arcana-ticket kind="Conferir" tone="wine" stamp="images/diary/butterfly.webp">
              <h1 id="check-title">Está tudo <em>certo</em>?</h1>
              <p class="lead">É assim que vai sair no papel. Leia com calma: o arquivo é feito só para você.</p>
              <dl>
                <div><dt>Título</dt><dd>{{ r.title }}</dd></div>
                <div><dt>Nomes</dt><dd [class.none]="!r.names">{{ r.names || "Sem nomes" }}</dd></div>
                <div><dt>Data</dt><dd>{{ day(r.date) }}</dd></div>
                <div><dt>Hora</dt><dd>{{ r.time ? r.time + (r.second ? ", a segunda" : "") : "Não informada" }}</dd></div>
                <div><dt>Cidade</dt><dd>{{ r.place.label }}</dd></div>
                <div><dt>Quadro</dt><dd>{{ arts[r.model] }}, {{ palettes[r.palette] }}</dd></div>
              </dl>
              <button type="button" class="text-link" (click)="dialog.close()">Quero mudar algo</button>
              <form #form="ngForm" (ngSubmit)="order()">
                <label for="order-email">E-mail que vai receber o arquivo</label>
                <input id="order-email" name="email" type="email" email required maxlength="254" autocomplete="email" [(ngModel)]="email" />
                @if (siteKey) { <arcana-captcha [siteKey]="siteKey" action="order" (tokenChange)="captcha.set($event)" /> }
                @if (error()) { <p class="feedback error" role="alert">{{ error() }}</p> }
                <div class="pay">
                  <b>{{ price(o.price_cents) }}</b>
                  <button class="button" [disabled]="!seen() || busy() || form.invalid || (siteKey && !captcha())">{{ busy() ? "Aguarde…" : seen() ? "Ir para o Pix" : "Desenhando…" }}</button>
                </div>
                <p class="small">Guardamos seu e-mail e os dados deste quadro para entregar o pedido. O arquivo é liberado em até {{ o.hours }} horas depois do Pix. Ao continuar, você aceita os <a class="text-link" routerLink="/termos" target="_blank">termos de compra</a>. Veja também <a class="text-link" routerLink="/privacidade" target="_blank">como cuidamos dos seus dados</a>.</p>
              </form>
            </arcana-ticket>
          </div>
        }
      }
    </dialog>
  `,
  styles: `
    .way { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 4px 16px; align-items: center; margin-top: 14px; padding: 16px 18px; background: #fffaf0b0; box-shadow: inset 0 0 0 1px #a87a3580, 0 2px 5px #0003; }
    .way svg { width: 40px; fill: none; stroke: #7c1226; stroke-width: 1.5; }
    .way p { margin: 0; line-height: 1.25; }
    .way strong { display: block; font: 700 18px/1.3 Cinzel, serif; color: #7c1226; }
    .way span { font-size: 18px; font-weight: 600; }
    .way b { font: 700 23px/1 "Playfair Display", serif; color: #7c1226; white-space: nowrap; }
    /* The step that holds it may be out of sight. */
    dialog { visibility: visible; box-sizing: border-box; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: auto; background: #0b0306f2; color: #3b1a16; }
    dialog::backdrop { background: #0b0306; }
    .check { box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 360px) minmax(0, 700px); justify-content: center; align-items: center; gap: clamp(26px, 4vw, 60px); min-height: 100%; padding: 28px 30px; }
    .wall { position: relative; }
    .wall::before { content: ""; position: absolute; inset: -30%; background: radial-gradient(#ffb45a38, #0000 62%); pointer-events: none; }
    .frame { position: relative; aspect-ratio: 848 / 1200; padding: 10px; background: linear-gradient(135deg, #fff0c0, #a8702c 12%, #f0cf86 22%, #74480f 38%, #dcae5c 52%, #6b410e 66%, #ffe7ae 80%, #8a5818); box-shadow: inset 0 0 0 1px #3d2408, 0 30px 46px #000c, 0 6px 12px #000a; }
    .frame img { display: block; width: 100%; height: 100%; box-shadow: 0 0 0 1px #3d2408; transition: opacity .35s; }
    .wall .feedback { position: relative; margin: 16px 0 0; }
    .frame[aria-busy="true"] img { opacity: .4; }
    h1 { max-width: 330px; margin: 0 0 12px; font-size: 41px; }
    .lead { max-width: 330px; margin: 0 0 16px; font-size: 20px; line-height: 1.25; font-weight: 600; }
    dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 24px; margin: 0; }
    dl div { padding: 8px 0 7px; border-top: 1px solid #a87a3577; }
    dt { font: 700 14px/1.3 Cinzel, serif; color: #7c1226; }
    dd { margin: 0; font-size: 22px; line-height: 1.2; font-weight: 600; overflow-wrap: anywhere; }
    .none { font-style: italic; opacity: .7; }
    form { margin-top: 12px; }
    form input { width: 100%; }
    .pay { display: flex; align-items: center; gap: 22px; margin-top: 20px; }
    .pay b { font: 700 31px/1 "Playfair Display", serif; color: #7c1226; white-space: nowrap; }
    form .small a { padding: 0; font-size: inherit; color: #7c1226; }
    form .small { margin: 14px 0 0; font-size: 17px; line-height: 1.3; font-weight: 600; }
    @media (max-width: 900px) {
      .check { grid-template-columns: minmax(0, 620px); padding: 20px 12px 34px; }
      .wall { justify-self: center; width: 190px; }
    }
    @media (max-width: 760px) {
      .way { grid-template-columns: minmax(0, 1fr) auto; padding: 12px 14px; }
      .way svg { display: none; }
      .way p { display: contents; }
      .way b { grid-area: 1 / 2; }
      .way span { grid-column: 1 / -1; line-height: 1.2; }
      h1 { max-width: 205px; min-height: 84px; font-size: 33px; }
      .lead { max-width: none; }
      dl { gap: 0 16px; }
      dd { font-size: 20px; }
      .pay { flex-wrap: wrap; gap: 14px; }
    }
  `,
})
export class TakeHomeComponent {
  readonly recipe = input.required<Recipe | null>();
  /** The preview that hangs on the wall. */
  readonly preview = input.required<SkyPreviewComponent>();
  /** Nobody confirms an art that is not the one on the screen. */
  readonly seen = computed(() => !!this.recipe() && this.preview().drawn() === this.recipe());
  readonly price = price;
  readonly arts = ARTS;
  readonly palettes = PALETTES;
  readonly day = (date: string) => long.format(new Date(date));
  readonly offer = signal<Offer | null>(null);
  readonly buying = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");
  readonly captcha = signal("");
  readonly siteKey = window.ARCANA_CONFIG?.turnstileSiteKey || "";
  private readonly api = inject(ArcanaService);
  private readonly orders = inject(OrdersService);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  email = "";

  constructor() {
    // Without an open sale the page only shows the preview.
    this.orders.offer().then((o) => this.offer.set(o.available ? o : null), (e) => console.warn("The offer could not be loaded", e));
  }
  start() {
    this.email ||= this.api.user()?.email ?? "";
    this.buying.set(true);
this.error.set("");
    this.dialog().nativeElement.showModal();
  }
  async order() {
    const recipe = this.recipe();
    if (this.busy() || !recipe || !this.seen()) return;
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
