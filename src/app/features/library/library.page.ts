import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Card } from "../../core/api/models";
import { cardBack } from "../../shared/cards/card-art";
import { CardFaceComponent } from "../../shared/ui/card-face.component";
@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, CardFaceComponent],
  template: ` <section class="library-page">
    <div class="page-heading">
      <h1>As cartas que <em>falam.</em></h1>
      <p class="lead">
        78 símbolos para explorar seu momento. Conheça os significados que
        sustentam as leituras.
      </p>
    </div>
    <div class="catalog-filters">
      <label for="search">Buscar uma carta</label
      ><input
        id="search"
        type="search"
        [ngModel]="query()"
        (ngModelChange)="query.set($event)"
        placeholder="Nome ou significado"
      /><label for="arcana">Arcanos</label
      ><select
        id="arcana"
        [ngModel]="arcana()"
        (ngModelChange)="arcana.set($event)"
      >
        <option value="all">Todos</option>
        <option value="major">Maiores</option>
        <option value="minor">Menores</option>
      </select>
    </div>
    @if (loading()) {
      <p class="feedback" role="status">Abrindo o baralho…</p>
    }
    @if (error()) {
      <p class="feedback error" role="alert">
        {{ error() }}
        <button class="text-link" (click)="load()">Tentar novamente</button>
      </p>
    }
    <p class="muted small" aria-live="polite">{{ filtered().length }} cartas</p>
    <div class="library-grid">
      @for (card of filtered(); track card.id) {
        <article class="library-card">
          @defer (on viewport) {
            <arcana-card-face [cardId]="card.id" [name]="card.name" />
          } @placeholder {
            <img class="back" [src]="cardBack" alt="" />
          }
          <div>
            <p class="eyebrow">
              {{ card.arcana === "major" ? "Arcano maior" : "Arcano menor" }}
            </p>
            <h2>{{ card.name }}</h2>
            <p>{{ card.meaning }}</p>
          </div>
        </article>
      }
    </div>
    @if (!loading() && !error() && !filtered().length) {
      <p class="feedback">Nenhuma carta encontrada. Experimente outro termo.</p>
    }
    <a class="button" routerLink="/app/leitura">Abrir uma tiragem</a>
  </section>`,
  styles: `
    .library-page { max-width: 1240px; margin: auto; padding: 40px 30px 56px; text-align: center; }
    .lead { margin-inline: auto; }
    .catalog-filters { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px 14px; margin: 20px 0 6px; }
    .catalog-filters label { margin: 0; }
    .catalog-filters input { width: 300px; }
    .library-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 34px 26px; margin: 18px 0 34px; }
    .library-card { transition: translate .25s; }
    .library-card:hover { translate: 0 -6px; }
    .library-card arcana-card-face, .back { display: block; width: 100%; aspect-ratio: 288 / 540; margin-bottom: 12px; filter: drop-shadow(0 12px 18px #000a); }
    .library-card h2 { margin: 2px 0 6px; font-size: 21px; }
    .library-card p { margin: 0; font-size: 18px; line-height: 1.35; }
    @media (max-width: 760px) {
      .library-page { padding: 28px 14px 40px; }
      .library-grid { grid-template-columns: 1fr 1fr; gap: 26px 14px; }
      .library-card h2 { font-size: 18px; }
      .library-card p { font-size: 17px; }
    }
  `,
})
export class LibraryPage {
  private readonly api = inject(ArcanaService);
  readonly cardBack = cardBack;
  readonly cards = signal<Card[]>([]);
  readonly query = signal("");
  readonly arcana = signal("all");
  readonly loading = signal(true);
  readonly error = signal("");
  readonly filtered = computed(() =>
    this.cards().filter(
      (card) =>
        (this.arcana() === "all" || card.arcana === this.arcana()) &&
        (card.name + " " + card.meaning)
          .toLocaleLowerCase("pt-BR")
          .includes(this.query().trim().toLocaleLowerCase("pt-BR")),
    ),
  );
  constructor() {
    void this.load();
  }
  async load() {
    this.loading.set(true);
    this.error.set("");
    try {
      this.cards.set(
        await this.api.request<Card[]>(
          "/cards",
          "GET",
          undefined,
          undefined,
          false,
        ),
      );
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }
}
