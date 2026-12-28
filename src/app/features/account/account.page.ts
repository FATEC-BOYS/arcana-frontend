import { Component, ViewChild, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import {
  ArcanaService,
  ApiError,
  errorText,
} from "../../core/api/arcana.service";
import { CaptchaComponent } from "../../shared/ui/captcha.component";
import { Usage } from "../../core/api/models";
import { HostService } from "../../shared/host/host.service";
@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, CaptchaComponent],
  template: `
    <section class="account-page">
      <div class="account-art" aria-hidden="true">
        <img [src]="host().poses.smile" alt="" />
      </div>
      <div class="account-form panel">
        @if (api.signedIn() && mode === "profile") {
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
        } @else {
          <h1>
            {{
              mode === "login"
                ? "Volte ao seu"
                : mode === "forgot"
                  ? "Recupere seu"
                  : mode === "reset"
                    ? "Renove seu"
                    : "Abra seu"
            }}
            <em>{{
              mode === "forgot" || mode === "reset" ? "acesso" : "livro"
            }}</em>
          </h1>
          <p class="lead">
            {{
              mode === "register"
                ? "Guarde suas leituras e escreva suas próprias reflexões."
                : "Um instante para voltar a você."
            }}
          </p>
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
              ><input
                id="password"
                name="password"
                [(ngModel)]="password"
                type="password"
                minlength="10"
                maxlength="128"
                required
                [autocomplete]="
                  mode === 'login' ? 'current-password' : 'new-password'
                "
              />
              <p class="muted small">Use de 10 a 128 caracteres.</p>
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
              {{
                busy()
                  ? "Aguarde…"
                  : mode === "forgot"
                    ? "Enviar instruções"
                    : mode === "reset"
                      ? "Salvar nova senha"
                      : mode === "login"
                        ? "Entrar no meu livro"
                        : "Começar meu diário"
              }}
            </button>
          </form>
          <p class="account-switch">
            @if (mode !== "login") {
              <a routerLink="/entrar">Entrar</a>
            }
            @if (mode !== "register") {
              <a routerLink="/cadastro">Criar conta</a>
            }
            @if (mode !== "forgot") {
              <a routerLink="/recuperar-senha">Esqueci minha senha</a>
            }
          </p>
        }
        @if (error()) {
          <p class="feedback error" role="alert">{{ error() }}</p>
        }
        @if (notice()) {
          <p class="feedback" role="status">{{ notice() }}</p>
        }
      </div>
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
    .account-switch a {
      color: var(--gold-bright);
    }
    @media (max-width: 760px) {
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
  readonly mode: "register" | "login" | "forgot" | "reset" | "profile" =
    this.route.snapshot.data["mode"] || "register";
  readonly busy = signal(false);
  readonly error = signal("");
  readonly notice = signal("");
  readonly usage = signal<Usage | null>(null);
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
    if (this.api.signedIn() && this.mode === "profile") void this.loadProfile();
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
