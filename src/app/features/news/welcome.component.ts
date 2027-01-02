import { Component, computed, effect, inject, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { NavigationEnd, Router } from "@angular/router";
import { filter } from "rxjs";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { ReaderComponent } from "../../shared/ui/reader.component";
import { LegalService } from "../legal/legal.service";
import { TermsTextComponent } from "../legal/terms-text.component";
import { stands, TERMS } from "../legal/terms.version";
import { News, NewsService } from "./news.service";

const day = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" });

/** What waits for a person inside the account: terms that changed, and then what is new. */
@Component({
  selector: "arcana-welcome",
  standalone: true,
  imports: [ReaderComponent, TermsTextComponent],
  template: `
    @if (terms()) {
      <arcana-reader #reader name="Termos de uso e compra" action="Li e aceito" away="Sair da conta" [locked]="true" [closable]="false" [busy]="busy()" [error]="error()" (answered)="accept()" (closed)="leave()"><arcana-terms-text /></arcana-reader>
    } @else if (news().length) {
      <arcana-reader #reader [name]="news().length > 1 ? 'Novidades no Arcana' : 'Novidade no Arcana'" action="Li, obrigado" away="Ver depois" (answered)="thank()" (closed)="later()">
        @for (n of news(); track n.id) {
          <section class="note"><p class="day">{{ when(n.id) }}</p><h3>{{ n.title }}</h3>@for (p of n.text; track $index) { <p>{{ p }}</p> }</section>
        }
      </arcana-reader>
    }
  `,
  styles: `
    .note + .note { margin-top: 20px; padding-top: 18px; border-top: 1px dashed #a87a3599; }
    .note h3 { margin: 0 0 6px; font: 700 21px/1.25 Cinzel, serif; color: #7c1226; }
    .note p { margin: 0 0 8px; font-size: 20px; line-height: 1.45; font-weight: 600; color: #3b1a16; }
    .note .day { margin: 0; font-size: 17px; color: #6e4b38; }
  `,
})
export class WelcomeComponent {
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  private readonly service = inject(NewsService);
  private readonly legal = inject(LegalService);
  private readonly reader = viewChild<ReaderComponent>("reader");
  private readonly moved = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd)));
  readonly busy = signal(false);
  readonly error = signal("");
  readonly news = signal<News[]>([]);
  /** "Ver depois" holds until the site is opened again. */
  private readonly postponed = signal(false);
  private readonly inside = computed(() => {
    this.moved();
    return this.router.url.startsWith("/app/") ? this.api.user() : null;
  });
  /** A server that does not keep the terms yet says nothing about them. */
  readonly terms = computed(() => {
    const user = this.inside();
    return !!user && user.terms_version !== undefined && !stands(user.terms_version);
  });
  readonly when = (id: string) => day.format(new Date(id.slice(0, 10) + "T00:00Z"));

  constructor() {
    effect(() => {
      const user = this.inside();
      if (!user || user.news_seen === undefined || this.postponed() || this.terms()) return this.news.set([]);
      this.service.unread(user.news_seen).then((news) => this.api.user()?.id === user.id && this.news.set(news)).catch(() => {});
    });
    effect(() => {
      if (this.terms()) void this.legal.load();
    });
    effect(() => this.reader()?.open());
  }
  async accept() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set("");
    try {
      await this.api.request("/me/terms", "POST", { version: TERMS.version });
      this.reader()?.close();
      this.api.user.update((user) => user && { ...user, terms_version: TERMS.version });
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
  async leave() {
    try {
      await this.api.logout(false);
    } catch {
      // Without a connection this device still leaves.
      this.api.clear();
      await this.router.navigate(["/entrar"]);
    }
  }
  thank() {
    const [last] = this.news();
    this.later();
    // If it fails, the same news comes back another day.
    this.service.mark(last.id).catch((e) => console.warn("The news could not be marked", e));
  }
  later() {
    this.reader()?.close();
    this.postponed.set(true);
  }
}
