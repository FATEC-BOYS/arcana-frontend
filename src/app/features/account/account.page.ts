import { Component, ViewChild, computed, inject, signal } from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import {
  ArcanaService,
  ApiError,
  errorText,
} from "../../core/api/arcana.service";
import { CaptchaComponent } from "../../shared/ui/captcha.component";
import { Encounters, Usage } from "../../core/api/models";
import { artOf } from "../../shared/cards/card-art";
import { NamelessFigureComponent } from "../../shared/nameless/nameless-figure.component";
import { HostService, Mood } from "../../shared/host/host.service";
import { TicketComponent } from "../../shared/ui/ticket.component";

type Mode = "register" | "login" | "forgot" | "reset" | "profile";
/** What each door has printed on its ticket. */
const DOORS: Record<Exclude<Mode, "profile">, { kind: string; tone: "blue" | "rust" | "wine"; stamp: string; mood: Mood; title: [string, string]; lead: string; action: string }> = {
  login: { kind: "Bilhete de volta", tone: "blue", stamp: "images/diary/key.webp", mood: "smile", title: ["Volte ao seu", "livro"], lead: "Um instante para voltar a você.", action: "Entrar no meu livro" },
  register: { kind: "Primeiro bilhete", tone: "rust", stamp: "images/diary/butterfly.webp", mood: "smile", title: ["Abra seu", "livro"], lead: "Guarde suas leituras e escreva suas próprias reflexões.", action: "Começar meu diário" },
  forgot: { kind: "Segunda via", tone: "wine", stamp: "images/diary/letter-stamped.webp", mood: "thoughtful", title: ["Recupere seu", "acesso"], lead: "Mandamos por e-mail um link para você criar outra senha.", action: "Enviar instruções" },
  reset: { kind: "Segunda via", tone: "wine", stamp: "images/diary/key.webp", mood: "smile", title: ["Renove seu", "acesso"], lead: "Escolha uma senha nova para o seu livro.", action: "Salvar nova senha" },
};

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, CaptchaComponent, NamelessFigureComponent, NgTemplateOutlet, TicketComponent],
  template: `
    <section class="account-page" [class.door]="door">
      @if (mode === "profile") {
        <aside class="tag" aria-label="Sua carta">
          <svg class="string" viewBox="0 0 300 170" aria-hidden="true">
            @for (layer of ["shade", "cord", "twist"]; track layer) {
              <g [class]="layer"><path d="M150 148C96 120 40 70-30 58" /><path d="M150 148C128 96 190 30 250-60" /><path d="M141 150C118 130 150 112 160 130S140 168 152 158" /></g>
            }
          </svg>
          <p class="tag-title"><span>Arcana</span><span>Sem nome</span></p>
          <div class="tag-face">
            <img [src]="face()" alt="" />
            <svg class="tag-frame" viewBox="0 0 300 460" preserveAspectRatio="none" aria-hidden="true">
              <path class="cut" d="M0 0H300V460H0ZM48 8A40 40 0 0 1 8 48V412A40 40 0 0 1 48 452H252A40 40 0 0 1 292 412V48A40 40 0 0 1 252 8Z" fill-rule="evenodd" />
              <path d="M48 8A40 40 0 0 1 8 48V412A40 40 0 0 1 48 452H252A40 40 0 0 1 292 412V48A40 40 0 0 1 252 8Z" /><path d="M2 2H298V458H2Z" />
              @for (at of ["22 22", "278 22", "22 438", "278 438"]; track at) {
                <path class="sun" [attr.transform]="'translate(' + at + ')'" d="M0-17 2.6-6.3 8.5-14.7 6.3-2.6 17 0 6.3 2.6 8.5 14.7 2.6 6.3 0 17-2.6 6.3-8.5 14.7-6.3 2.6-17 0-6.3-2.6-8.5-14.7-2.6-6.3Z" />
              }
            </svg>
          </div>
          <div class="tag-ticket">
            <div class="tag-stamp">
              @if (nights(); as n) { <arcana-nameless-figure [path]="n.found" [total]="n.total" /> }
            </div>
            <p>
              <strong>{{ api.user()?.name }}</strong>
              @if (nights(); as n) {
                <span><b>{{ n.found.length }}</b>/{{ n.total }} arcanos encontrados</span>
                <progress [value]="n.found.length" [max]="n.total" aria-hidden="true"></progress>
              }
            </p>
          </div>
        </aside>
      } @else if (door) {
        <div class="account-art" aria-hidden="true">
          <img [src]="host().poses[door.mood]" alt="" />
        </div>
      }
      @if (mode === "profile") {
        <div class="account-form letter">
          <h1>Seu <em>espaço</em></h1>
          <p class="lead">{{ api.user()?.email }}</p>
          <form #profileForm="ngForm" (ngSubmit)="saveProfile()">
            <label for="profile-name">Como podemos chamar você?</label
            ><input
              id="profile-name"
              name="profileName"
              [(ngModel)]="name"
              required
              maxlength="80"
            /><button class="button" [disabled]="busy() || profileForm.invalid">
              Salvar nome
            </button>
          </form>
          @if (usage()) {
            <p class="muted">
              Hoje: {{ usage()!.quotas["reading"].used }} de
              {{ usage()!.quotas["reading"].limit }} leituras. Renovação à
              meia-noite UTC.
            </p>
          }
          <a class="text-link" routerLink="/app/diario">Abrir meu diário</a
          ><button
            class="button secondary"
            (click)="logout()"
            [disabled]="busy()"
          >
            Sair de todos os dispositivos
          </button>
          <details>
            <summary>Excluir minha conta</summary>
            <p>
              Isso remove permanentemente suas leituras, mapas e anotações.
              Digite seu e-mail para confirmar.
            </p>
            <label for="delete-email">Seu e-mail</label
            ><input id="delete-email" [(ngModel)]="confirmation" /><button
              class="button"
              [disabled]="busy() || confirmation !== api.user()?.email"
              (click)="deleteAccount()"
            >
              Excluir definitivamente
            </button>
          </details>
          <ng-container [ngTemplateOutlet]="answers" />
        </div>
      } @else if (door) {
        <arcana-ticket class="pass" [kind]="door.kind" [tone]="door.tone" [stamp]="door.stamp">
          <h1>{{ door.title[0] }} <em>{{ door.title[1] }}</em></h1>
          @if (mode === "register" && name.trim()) {
            <p class="lead bearer"><span>Em nome de</span> <strong>{{ name }}</strong></p>
          } @else {
            <p class="lead">{{ door.lead }}</p>
          }
          <form #form="ngForm" (ngSubmit)="submit()">
            @if (mode === "register") {
              <label for="name">Como podemos chamar você?</label
              ><input
                id="name"
                name="name"
                [(ngModel)]="name"
                required
                maxlength="80"
                autocomplete="name"
              />
            }
            @if (mode !== "reset") {
              <label for="email">Seu e-mail</label
              ><input
                id="email"
                name="email"
                [(ngModel)]="email"
                type="email"
                email
                required
                maxlength="254"
                autocomplete="email"
              />
            }
            @if (mode !== "forgot") {
              <label for="password">{{
                mode === "reset" ? "Sua nova senha" : "Sua senha"
              }}</label
              ><span class="secret"><input
                id="password"
                name="password"
                [(ngModel)]="password"
                [type]="shown() ? 'text' : 'password'"
                minlength="10"
                maxlength="128"
                required
                [autocomplete]="
                  mode === 'login' ? 'current-password' : 'new-password'
                "
              /><button type="button" class="text-link" [attr.aria-label]="shown() ? 'Esconder a senha' : 'Mostrar a senha'" (click)="shown.set(!shown())">{{ shown() ? "Esconder" : "Mostrar" }}</button></span>
              @if (mode !== "login") { <p class="small">Use de 10 a 128 caracteres.</p> }
            }
            @if (captchaRequired) {
              <arcana-captcha
                [siteKey]="siteKey"
                [action]="mode"
                (tokenChange)="captchaToken.set($event)"
              />
            }
            <button
              class="button"
              [disabled]="
                busy() ||
                form.invalid ||
                (mode === 'reset' && !resetToken) ||
                (captchaRequired && !captchaToken())
              "
            >
              {{ busy() ? "Aguarde…" : door.action }}
            </button>
          </form>
          <p class="account-switch">
            @if (mode !== "login") {
              <a class="text-link" routerLink="/entrar" queryParamsHandling="preserve">Entrar</a>
            }
            @if (mode !== "register") {
              <a class="text-link" routerLink="/cadastro" queryParamsHandling="preserve">Criar conta</a>
            }
            @if (mode !== "forgot") {
              <a class="text-link" routerLink="/recuperar-senha" queryParamsHandling="preserve">Esqueci minha senha</a>
            }
          </p>
          <ng-container [ngTemplateOutlet]="answers" />
        </arcana-ticket>
      }
      <ng-template #answers>
        @if (error()) {
          <p class="feedback error" role="alert">{{ error() }}</p>
        }
        @if (notice()) {
          <p class="feedback" role="status">{{ notice() }}</p>
        }
      </ng-template>
    </section>
  `,
  styles: `
    .account-page {
      display: grid;
      grid-template-columns: 1fr minmax(300px, 500px);
      align-items: center;
      gap: 30px;
      max-width: 1160px;
      min-height: 78vh;
      margin: auto;
      padding: 24px 30px 50px;
    }
    .account-art {
      align-self: end;
      margin-bottom: -50px;
      mask-image: linear-gradient(#000 80%, #0000);
    }
    .account-art img {
      display: block;
      width: 100%;
      max-height: 78vh;
      object-fit: contain;
      filter: drop-shadow(0 0 26px #000a);
    }
    .account-form {
      padding: 32px 42px 26px;
    }
    .account-form h1 {
      font-size: clamp(32px, 4vw, 46px);
    }
    .account-form .lead {
      overflow-wrap: anywhere;
    }
    .account-switch {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px 22px;
      margin: 6px 0 0;
    }
    /* The host stands behind the ticket that he hands over. */
    .door { grid-template-columns: minmax(0, 1fr) minmax(0, 690px); gap: 0; }
    .door .account-art { margin-right: -130px; }
    .door .account-art img { max-height: 88vh; }
    .pass { position: relative; z-index: 1; }
    .pass h1 { max-width: 330px; min-height: 104px; margin: 0 0 12px; font-size: 46px; }
    .pass .lead { margin-bottom: 2px; font-size: 21px; font-weight: 600; text-wrap: balance; }
    /* The name is written on the ticket while the person types it. */
    .bearer { display: flex; align-items: baseline; gap: 12px; height: 32px; }
    .bearer span { flex: none; }
    .bearer strong { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: 6px; font: 400 29px/32px "Petit Formal Script", cursive; color: #7c1226; }
    .pass input { width: 100%; padding: 7px 4px 8px; }
    .pass .small { margin: 2px 0 0; font-weight: 600; }
    .secret { position: relative; display: block; }
    .secret input { padding-right: 96px; }
    .secret button { position: absolute; right: 4px; bottom: 4px; font-size: 17px; }
    /* A luggage tag tied with a cord: the last arcana that found the person, and how far their card has been drawn. */
    .tag { position: relative; justify-self: center; box-sizing: border-box; width: min(360px, 100%); margin: 40px 0 60px; padding: 74px 18px 18px; rotate: -4deg; filter: drop-shadow(0 20px 18px #000c); transform-origin: 50% 0; animation: hang 2.4s ease-out; }
    .tag::before { content: ""; position: absolute; z-index: -1; inset: 0; background: linear-gradient(115deg, #ffffff1c, #0000 30% 70%, #0004), url("/images/book/paper.webp") center / 420px, #a8452c; background-blend-mode: normal, multiply, normal; clip-path: shape(from 0 52px, curve to 7% 30px with 0 30px, line to 30% 30px, curve to 50% 0 with 37% 0, curve to 70% 30px with 63% 0, line to 93% 30px, curve to 100% 52px with 100% 30px, line to 100% 100%, line to 0 100%, close); }
    @supports not (clip-path: shape(from 0 0, close)) { .tag::before { clip-path: polygon(0 46px, 6% 30px, 30% 30px, 40% 4px, 60% 4px, 70% 30px, 94% 30px, 100% 46px, 100% 100%, 0 100%); } }
    /* The eyelet. */
    .tag::after { content: ""; position: absolute; left: 50%; top: 17px; width: 40px; height: 40px; translate: -50%; border-radius: 50%; background: radial-gradient(circle, #1a0f0b 9px, #8a6a3c 10px, #f6e7c5 11px 18px, #b08a50 19px); box-shadow: 0 2px 3px #0007; }
    @keyframes hang { 0% { rotate: -10deg; } 35% { rotate: -1deg; } 65% { rotate: -5.5deg; } 100% { rotate: -4deg; } }
    .string { position: absolute; z-index: 2; left: 50%; top: -112px; width: 300px; translate: -50%; fill: none; overflow: visible; stroke-linecap: round; pointer-events: none; }
    .shade { stroke: #0009; stroke-width: 9; translate: 3px 5px; filter: blur(3px); }
    .cord { stroke: #e9dcc2; stroke-width: 8; }
    .twist { stroke: #8f7c5e; stroke-width: 8; stroke-dasharray: 1.5 5; stroke-linecap: butt; }
    .tag-title { position: absolute; top: 40px; left: 24px; right: 24px; display: flex; justify-content: space-between; margin: 0; font: 700 16px/1 Cinzel, serif; color: #5b1a10; text-shadow: 0 1px #e07a5a66; }
    .tag-title span { width: 104px; text-align: center; }
    .tag-face { position: relative; aspect-ratio: 300 / 460; background: #14040a; }
    .tag-face img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 45%; filter: brightness(1.45) saturate(1.1); }
    .tag-frame { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: #ffe0a0; stroke-width: 1.6; filter: drop-shadow(0 0 2px #ffcf7a88); }
    .cut { fill: #9c3c26; stroke: none; }
    .sun { fill: #ffe0a0; stroke: none; }
    .tag-ticket { position: absolute; z-index: 1; left: 44px; right: -54px; bottom: -26px; display: flex; align-items: center; gap: 15px; padding: 14px 20px 19px 14px; rotate: 7deg; background: linear-gradient(#0000 calc(100% - 7px), #b98a4c 0), url("/images/book/paper.webp") center / 380px; border-radius: 12px 12px 3px 3px; box-shadow: 0 9px 14px #0009; color: #33211a; }
    .tag-stamp { display: grid; place-items: center; flex: none; width: 84px; height: 84px; box-sizing: border-box; padding: 12px; background: radial-gradient(#33427e, #0e1230); outline: 1px solid #e9bd72; outline-offset: -5px; border: 5px dotted #fffaf0; background-clip: padding-box; box-shadow: 0 0 0 1px #fffaf0, 0 3px 6px #0006; color: #ffe6b0; --stroke: 3; }
    .tag-stamp arcana-nameless-figure { width: 100%; }
    .tag-ticket p { flex: 1; min-width: 0; margin: 0; color: #33211a; }
    .tag-ticket strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-bottom: 5px; border-bottom: 1px dashed #a87a35; font: 700 23px/1.2 Cinzel, serif; color: #7c1226; }
    .tag-ticket span { display: block; margin-top: 3px; font-size: 18px; line-height: 1.2; font-weight: 600; font-variant-numeric: lining-nums; }
    .tag-ticket b { font: 700 28px/1 "Playfair Display", serif; }
    progress { appearance: none; display: block; width: 100%; height: 5px; margin-top: 6px; border: 0; background: #b9a68c; }
    progress::-webkit-progress-bar { background: #b9a68c; }
    progress::-webkit-progress-value { background: linear-gradient(90deg, #a8700f, #ffe9a8); }
    progress::-moz-progress-bar { background: #c9903a; }

    @media (prefers-reduced-motion: reduce) { .tag { animation: none; } }
    @media (max-width: 760px) {
      .tag { width: 272px; margin: 74px 44px 66px 0; padding-inline: 14px; }
      .letter.account-form { margin-top: 0; }
      .account-page {
        grid-template-columns: 1fr;
        gap: 0;
        padding: 10px 12px 40px;
      }
      .account-art {
        height: 230px;
        margin: 0;
        overflow: hidden;
      }
      .door { grid-template-columns: minmax(0, 1fr); }
      .door .account-art { margin-right: 0; }
      .pass { margin-top: -34px; }
      .pass h1 { max-width: 220px; min-height: 92px; font-size: 35px; }
      .pass .lead { font-size: 19px; }
      .pass .bearer { height: 56px; }
      .account-art img {
        max-height: none;
        width: 330px;
        margin: auto;
      }
      .account-form {
        margin-top: -24px;
        padding: 26px 24px 20px;
      }
    }
  `,
})
export class AccountPage {
  readonly api = inject(ArcanaService);
  readonly host = inject(HostService).host;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly mode: Mode = this.route.snapshot.data["mode"] || "register";
  readonly door = this.mode === "profile" ? null : DOORS[this.mode];
  readonly shown = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");
  readonly notice = signal("");
  readonly usage = signal<Usage | null>(null);
  /** The arcana that already found the person draw the figure of their card. */
  readonly nights = signal<Encounters | null>(null);
  /** The last arcana found, or the observatory while none has come. */
  readonly face = computed(() => {
    const last = this.nights()?.found.at(-1);
    return last ? artOf(last.card_id) : "images/ritual/observatory.webp";
  });
  readonly siteKey = window.ARCANA_CONFIG?.turnstileSiteKey || "";
  readonly captchaRequired = Boolean(
    this.siteKey && ["register", "login", "forgot"].includes(this.mode),
  );
  readonly captchaToken = signal("");
  @ViewChild(CaptchaComponent) private captcha?: CaptchaComponent;
  name = "";
  email = "";
  password = "";
  confirmation = "";
  resetToken = "";
  constructor() {
    if (this.mode === "reset") {
      this.resetToken =
        new URLSearchParams(location.hash.slice(1)).get("token") || "";
      history.replaceState(null, "", location.pathname + location.search);
      if (!this.resetToken)
        this.error.set(
          "Abra o link enviado por e-mail para redefinir sua senha.",
        );
    }
    if (this.api.signedIn() && this.mode === "profile") {
      void this.loadProfile();
      void this.loadNights();
    }
  }
  /** The drawing is an extra: without it the account works the same. */
  private async loadNights() {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      this.nights.set(await this.api.request<Encounters>("/encounters?timezone=" + encodeURIComponent(zone)));
    } catch (e) {
      console.warn("The nights could not be loaded", e);
    }
  }
  async loadProfile() {
    try {
      const user = await this.api.profile();
      this.name = user.name;
      this.usage.set(await this.api.request<Usage>("/me/usage"));
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
  private async perform(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set("");
    this.notice.set("");
    try {
      await action();
    } catch (e) {
      this.error.set(
        this.mode === "login" && e instanceof ApiError && e.status === 401
          ? "E-mail ou senha incorretos. Confira e tente novamente."
          : errorText(e),
      );
    } finally {
      this.busy.set(false);
    }
  }
  async submit() {
    if (this.busy() || (this.captchaRequired && !this.captchaToken())) return;
    const challenge = this.captchaRequired
      ? { captcha_token: this.captchaToken() }
      : {};
    await this.perform(async () => {
      if (this.mode === "forgot") {
        await this.api.request(
          "/auth/forgot-password",
          "POST",
          { email: this.email, ...challenge },
          undefined,
          false,
        );
        this.notice.set(
          "Se houver uma conta com este e-mail, você receberá as instruções.",
        );
      } else if (this.mode === "reset") {
        await this.api.request(
          "/auth/reset-password",
          "POST",
          { token: this.resetToken, password: this.password },
          undefined,
          false,
        );
        this.api.clear();
        this.resetToken = "";
        this.notice.set("Senha atualizada. Entre novamente para continuar.");
      } else {
        await this.api.authenticate(
          this.mode === "login" ? "login" : "register",
          {
            email: this.email,
            ...challenge,
            password: this.password,
            ...(this.mode === "register" ? { name: this.name.trim() } : {}),
          },
        );
        this.password = "";
        const target = this.route.snapshot.queryParamMap.get("returnUrl");
        await this.router.navigateByUrl(
          target?.startsWith("/") && !target.startsWith("//")
            ? target
            : "/app/diario",
        );
      }
    });
    this.captcha?.reset();
  }
  async saveProfile() {
    await this.perform(async () => {
      await this.api.request("/me", "PATCH", { name: this.name.trim() });
      await this.api.profile();
      this.notice.set("Nome atualizado.");
    });
  }
  async logout() {
    await this.perform(() => this.api.logout());
  }
  async deleteAccount() {
    if (this.confirmation !== this.api.user()?.email) return;
    await this.perform(async () => {
      await this.api.request("/me", "DELETE");
      this.api.clear();
      await this.router.navigate(["/"]);
    });
  }
}
