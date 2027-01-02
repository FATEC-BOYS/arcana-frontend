import { Component, ViewChild, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import {
  ArcanaService,
  ApiError,
  errorText,
} from "../../core/api/arcana.service";
import { CaptchaComponent } from "../../shared/ui/captcha.component";
import { HostService, Mood } from "../../shared/host/host.service";
import { ReaderComponent } from "../../shared/ui/reader.component";
import { LegalService } from "../legal/legal.service";
import { TermsTextComponent } from "../legal/terms-text.component";
import { TERMS } from "../legal/terms.version";
import { NewsService } from "../news/news.service";
import { TicketComponent } from "../../shared/ui/ticket.component";

type Mode = "register" | "login" | "forgot" | "reset";
/** What each door has printed on its ticket. */
const DOORS: Record<Mode, { kind: string; tone: "night" | "rust" | "wine"; stamp: string; mood: Mood; title: [string, string]; lead: string; action: string }> = {
  login: { kind: "Bilhete de volta", tone: "night", stamp: "images/diary/key.webp", mood: "smile", title: ["Volte ao seu", "livro"], lead: "Um instante para voltar a você.", action: "Entrar no meu livro" },
  register: { kind: "Primeiro bilhete", tone: "rust", stamp: "images/diary/butterfly.webp", mood: "smile", title: ["Abra seu", "livro"], lead: "Guarde suas leituras e escreva suas próprias reflexões.", action: "Começar meu diário" },
  forgot: { kind: "Segunda via", tone: "wine", stamp: "images/diary/letter-stamped.webp", mood: "thoughtful", title: ["Recupere seu", "acesso"], lead: "Mandamos por e-mail um link para você criar outra senha.", action: "Enviar instruções" },
  reset: { kind: "Segunda via", tone: "wine", stamp: "images/diary/key.webp", mood: "smile", title: ["Renove seu", "acesso"], lead: "Escolha uma senha nova para o seu livro.", action: "Salvar nova senha" },
};

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, CaptchaComponent, ReaderComponent, TermsTextComponent, TicketComponent],
  template: `
    <section class="account-page">
      <div class="account-art" aria-hidden="true">
        <img [src]="host().poses[door.mood]" alt="" />
      </div>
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
            @if (mode === "register") {
              <label class="check agree"><input type="checkbox" [checked]="agreed()" (click)="$event.preventDefault(); reader.open()" /> <span>{{ agreed() ? "Li e aceito os termos de uso" : "Ler e aceitar os termos de uso" }}</span></label>
              <p class="small">O uso dos seus dados está em <a class="text-link" routerLink="/privacidade" target="_blank">Privacidade</a>.</p>
            }
            <button
              class="button"
              [disabled]="
                busy() ||
                form.invalid ||
                (mode === 'reset' && !resetToken) ||
                (mode === 'register' && !agreed()) ||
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
          @if (error()) { <p class="feedback error" role="alert">{{ error() }}</p> }
          @if (notice()) { <p class="feedback" role="status">{{ notice() }}</p> }
        </arcana-ticket>
    </section>
    <arcana-reader #reader name="Termos de uso e compra" action="Li e aceito" [locked]="true" (answered)="agreed.set(true); reader.close()" (closed)="reader.close()">@if (mode === "register") { <arcana-terms-text /> }</arcana-reader>
  `,
  styles: `
    .account-page {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 690px);
      align-items: center;
      max-width: 1160px;
      min-height: 78vh;
      margin: auto;
      padding: 24px 30px 50px;
    }
    .account-art {
      align-self: end;
      margin: 0 -130px -50px 0;
      mask-image: linear-gradient(#000 80%, #0000);
    }
    .account-art img {
      display: block;
      width: 100%;
      max-height: 88vh;
      object-fit: contain;
      filter: drop-shadow(0 0 26px #000a);
    }
    .account-switch {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px 22px;
      margin: 6px 0 0;
    }
    /* The host stands behind the ticket that he hands over. */
    .pass { position: relative; z-index: 1; }
    .pass h1 { max-width: 330px; min-height: 104px; margin: 0 0 12px; font-size: 46px; }
    .pass .lead { margin-bottom: 2px; font-size: 21px; font-weight: 600; text-wrap: balance; }
    /* The name is written on the ticket while the person types it. */
    .bearer { display: flex; align-items: baseline; gap: 12px; height: 32px; }
    .bearer span { flex: none; }
    .bearer strong { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: 6px; font: 400 29px/32px "Petit Formal Script", cursive; color: #7c1226; }
    .pass input:not([type="checkbox"]) { width: 100%; padding: 7px 4px 8px; }
    .pass .agree { display: flex; align-items: center; gap: 10px; margin: 16px 0 0; color: #3b1a16; font: 700 20px/1.2 var(--body); cursor: pointer; }
    .pass .agree input { border-color: #7c1226; }
    .pass .agree input::before { background: #7c1226; }
    .pass .small a { padding: 0; font-size: inherit; }
    .pass .small { margin: 2px 0 0; font-weight: 600; }
    .secret { position: relative; display: block; }
    .secret input { padding-right: 96px; }
    .secret button { position: absolute; right: 4px; bottom: 4px; font-size: 17px; }
    @media (max-width: 760px) {
      .account-page {
        grid-template-columns: minmax(0, 1fr);
        padding: 10px 12px 40px;
      }
      .account-art {
        height: 230px;
        margin: 0;
        overflow: hidden;
      }
      .pass { margin-top: -34px; }
      .pass h1 { max-width: 220px; min-height: 92px; font-size: 35px; }
      .pass .lead { font-size: 19px; }
      .pass .bearer { height: 56px; }
      .account-art img {
        max-height: none;
        width: 330px;
        margin: auto;
      }
    }
  `,
})
export class AccountPage {
  private readonly api = inject(ArcanaService);
  readonly host = inject(HostService).host;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly mode: Mode = this.route.snapshot.data["mode"] || "register";
  readonly door = DOORS[this.mode];
  readonly shown = signal(false);
  /** The box is only ticked at the end of the text. */
  readonly agreed = signal(false);
  private readonly news = inject(NewsService);
  readonly busy = signal(false);
  readonly error = signal("");
  readonly notice = signal("");
  readonly siteKey = window.ARCANA_CONFIG?.turnstileSiteKey || "";
  readonly captchaRequired = Boolean(
    this.siteKey && ["register", "login", "forgot"].includes(this.mode),
  );
  readonly captchaToken = signal("");
  @ViewChild(CaptchaComponent) private captcha?: CaptchaComponent;
  name = "";
  email = "";
  password = "";
  resetToken = "";
  constructor() {
    if (this.mode === "register") void inject(LegalService).load();
    if (this.mode === "reset") {
      this.resetToken =
        new URLSearchParams(location.hash.slice(1)).get("token") || "";
      history.replaceState(null, "", location.pathname + location.search);
      if (!this.resetToken)
        this.error.set(
          "Abra o link enviado por e-mail para redefinir sua senha.",
        );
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
            ...(this.mode === "register" ? { name: this.name.trim(), terms_version: TERMS.version } : {}),
          },
        );
        this.password = "";
        if (this.mode === "register") await this.news.catchUp();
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
}
