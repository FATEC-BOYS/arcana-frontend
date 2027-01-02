import { Component, computed, ElementRef, inject, input, model, output, signal } from "@angular/core";
import { Card, Encounter } from "../../core/api/models";
import { artOf } from "../../shared/cards/card-art";
import { numeralOf } from "../../shared/cards/card-ranks";
import { DatePipe } from "@angular/common";

/** Every card side by side, with all that the chosen one says on a single sheet. No 3D is needed. */
@Component({
  selector: "arcana-card-gallery",
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="tools">
      <label><span class="sr">Buscar uma carta</span><input type="search" placeholder="Buscar uma carta ou um tema" autocomplete="off" maxlength="80" [value]="query()" (input)="query.set(field.value)" #field /></label>
      <div role="group" aria-label="Partes do baralho">
        @for (name of parts(); track name; let i = $index) {
          <button type="button" [attr.aria-pressed]="part() === i" (click)="choose(i)">{{ name }}</button>
        }
      </div>
    </div>
    <ul [class.narrowed]="card()">
      @for (c of cards(); track c.id) {
        <li>
          <button type="button" class="card" [class.minor]="c.arcana !== 'major'" [attr.aria-pressed]="card() === c" (click)="open(c)">
            <img [src]="artOf(c.id)" alt="" loading="lazy" decoding="async" />
            <span class="numeral" aria-hidden="true">{{ numeralOf(c.id) }}</span>
            <strong>{{ c.name }}</strong>
          </button>
        </li>
      } @empty {
        <li class="none">Nenhuma carta encontrada. Experimente outro nome ou tema.</li>
      }
    </ul>
    @if (card(); as c) {
      <section class="letter" aria-label="Significado" tabindex="-1">
        <header><p>{{ place() + 1 }} de {{ cards().length }}</p><button type="button" class="text-link" (click)="shut()">Fechar</button></header>
        <h2>{{ c.name }}</h2>
        <p>{{ c.meaning }}</p>
        <p class="question">{{ c.question }}</p>
        <h3>Invertida</h3><p>{{ c.reversed }}</p>
        <h3>Amor</h3><p>{{ c.love }}</p>
        <h3>Trabalho</h3><p>{{ c.work }}</p>
        @if (met(); as night) { <p class="met">Encontrou você em {{ night.night | date: "dd/MM/yyyy" }}.</p> }
        <footer>
          <button type="button" class="text-link" [disabled]="place() < 1" (click)="step(-1)">Carta anterior</button>
          <button type="button" class="text-link" [disabled]="place() + 1 >= cards().length" (click)="step(1)">Próxima carta</button>
        </footer>
      </section>
    }
  `,
  styleUrl: "./gallery.component.css",
})
export class CardGalleryComponent {
  readonly cards = input.required<readonly Card[]>();
  readonly parts = input.required<readonly string[]>();
  readonly part = input.required<number>();
  readonly nights = input.required<readonly Encounter[]>();
  readonly query = model.required<string>();
  readonly chosePart = output<number>();
  readonly artOf = artOf;
  readonly numeralOf = numeralOf;
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly chosen = signal("");
  /** A card that the filter took away is no longer open. */
  readonly card = computed(() => this.cards().find((c) => c.id === this.chosen()));
  readonly place = computed(() => this.cards().findIndex((c) => c.id === this.chosen()));
  readonly met = computed(() => this.nights().find((x) => x.card_id === this.chosen()));

  choose(part: number) {
    this.chosePart.emit(part);
    this.root.nativeElement.scrollTop = 0;
  }
  open(card: Card) {
    this.chosen.set(card.id);
    // Once the sheet is laid, whoever uses the keyboard or a reader goes straight to it.
    setTimeout(() => {
      const sheet = this.root.nativeElement.querySelector<HTMLElement>("section");
      sheet?.scrollTo(0, 0);
      sheet?.focus({ preventScroll: true });
      this.root.nativeElement.querySelector('.card[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
    });
  }
  step(way: number) {
    const card = this.cards()[this.place() + way];
    if (card) this.open(card);
  }
  shut() {
    const id = this.chosen();
    this.chosen.set("");
    const i = this.cards().findIndex((c) => c.id === id);
    this.root.nativeElement.querySelectorAll<HTMLElement>(".card")[i]?.focus();
  }
}
