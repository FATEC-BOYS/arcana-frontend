import { Component, effect, input, signal } from "@angular/core";
import { cardBack, cardFront } from "../cards/card-art";

/** The painted front of a card, showing the back until it is ready; decorative, the page names the card in text. */
@Component({
  selector: "arcana-card-face",
  standalone: true,
  template: `<img [src]="src()" alt="" />`,
  styles: `
    :host { display: block; aspect-ratio: 288 / 540; }
    img { display: block; width: 100%; height: 100%; }
  `,
})
export class CardFaceComponent {
  readonly cardId = input.required<string>();
  readonly name = input.required<string>();
  readonly reversed = input(false);
  readonly src = signal(cardBack);
  constructor() {
    effect((onCleanup) => {
      let current = true;
      onCleanup(() => (current = false));
      void cardFront(this.cardId(), this.name(), this.reversed()).then((image) => {
        if (current) this.src.set(image);
      });
    });
  }
}
