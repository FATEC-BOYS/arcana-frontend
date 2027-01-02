import { Component, computed, input, output } from "@angular/core";
import { Card } from "../../core/api/models";
import { numeralOf } from "../../shared/cards/card-ranks";

const TURN = Math.PI * 2;
const at = (radius: number, angle: number) =>
  `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`;
const marks = (count: number, draw: (i: number, angle: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i, (i / count) * TURN)).join("");

const TICKS = marks(176, (i, a) => `M${at(300, a)}L${at(i % 8 ? 294 : 286, a)}`);
const SUN = marks(16, (i, a) => `M${at(312, a - 0.055)}L${at(i % 2 ? 344 : 366, a)}L${at(312, a + 0.055)}`);
const RAYS = marks(44, (i, a) => {
  const width = i % 2 ? 0.012 : 0.03, length = i % 2 ? 360 : 470;
  return `M${at(120, a)}L${at(length, a - width)}L${at(length, a + width)}Z`;
});

/** The golden wheel: one numeral for each major arcana of the catalogue, lit when it was found. */
@Component({
  selector: "arcana-wheel",
  standalone: true,
  templateUrl: "./wheel.component.html",
  styleUrl: "./wheel.component.css",
  host: { "[class.revealing]": "revealing()" },
})
export class WheelComponent {
  readonly cards = input.required<Card[]>();
  readonly found = input.required<ReadonlySet<string>>();
  readonly needle = input<number | null>(null);
  readonly revealing = input(false);
  readonly pick = output<string>();
  readonly ticks = TICKS;
  readonly sun = SUN;
  readonly rays = RAYS;
  readonly numerals = computed(() =>
    this.cards().map((card, i, all) => {
      const angle = (i / all.length) * TURN - Math.PI / 2;
      const text = numeralOf(card.id);
      return { ...card, text, size: text.length > 3 ? 13 : 17, x: 268 * Math.cos(angle), y: 268 * Math.sin(angle) };
    }),
  );
  /** The star that joins each numeral to another seven places ahead. */
  readonly star = computed(() => {
    const step = TURN / this.cards().length;
    return this.cards().map((_, i) => `M${at(236, i * step)}L${at(236, (i + 7) * step)}`).join("");
  });
}
