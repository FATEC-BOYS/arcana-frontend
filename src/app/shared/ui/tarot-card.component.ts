import { Component, input, output } from "@angular/core";
import { cardBack } from "../cards/card-art";
import { CardFaceComponent } from "./card-face.component";

/** A face-down card that turns over once revealed. */
@Component({
  selector: "arcana-tarot-card",
  standalone: true,
  imports: [CardFaceComponent],
  template: `
    <button
      type="button"
      [class.revealed]="revealed()"
      [attr.aria-label]="revealed() ? 'Carta revelada: ' + label() : 'Revelar carta ' + position()"
      (click)="reveal.emit()"
    >
      <img [src]="cardBack" alt="" />
      @if (revealed()) {
        <arcana-card-face [cardId]="cardId()" [name]="label()" [reversed]="reversed()" />
      }
    </button>
  `,
  styles: `
    :host { display: block; width: 100%; perspective: 1200px; }
    button { position: relative; display: block; width: 100%; padding: 0; border: 0; border-radius: 10px; background: none; cursor: pointer; transform-style: preserve-3d; transition: transform .8s cubic-bezier(.4, .1, .2, 1), translate .25s; }
    button:hover { translate: 0 -6px; }
    .revealed { transform: rotateY(180deg); }
    img { display: block; width: 100%; aspect-ratio: 288 / 540; backface-visibility: hidden; }
    arcana-card-face { position: absolute; inset: 0; transform: rotateY(180deg); backface-visibility: hidden; }
  `,
})
export class TarotCardComponent {
  readonly cardId = input.required<string>();
  readonly label = input.required<string>();
  readonly position = input.required<number>();
  readonly reversed = input(false);
  readonly revealed = input(false);
  readonly reveal = output<void>();
  readonly cardBack = cardBack;
}
