import { Component, computed, DestroyRef, effect, ElementRef, inject, input, linkedSignal, output, signal, untracked } from "@angular/core";
import { Card } from "../../core/api/models";
import { numeralOf } from "../../shared/cards/card-ranks";
import { CardFaceComponent } from "../../shared/ui/card-face.component";

/** Where a card of the fan lies on the screen: its centre, its angle and its lean in degrees, and its width. */
export interface Slot { x: number; y: number; angle: number; lean: number; width: number; eye: number }
/** How far the table is from the eye, in widths of a card. */
const EYE = 8;
/** The cards lie on the table, which is seen from above and from the front. */
const LEAN = 46;

/** How much larger something looks when it lies so far down the table. */
const nearness = (along: number, eye: number) => eye / (eye - along * Math.sin((LEAN * Math.PI) / 180) || 1);
/** Space between two cards, in widths of a card: the number in the middle of each one stays in sight. */
const STEP = 0.64;
/** How much lower the ends of the arc are than its middle. */
const DROP = { ofCard: 0.54, ofHalf: 0.2 };
/** Pixels that a pointer moves before it counts as a drag, and how long the fan keeps going after it. */
const DRAG = 6, GLIDE_MS = 160;

/** The cards of one part of the deck, open on the table like a hand of cards. */
@Component({
  selector: "arcana-card-fan",
  standalone: true,
  imports: [CardFaceComponent],
  template: `
    <ol role="radiogroup" aria-label="Cartas do leque" [style.transform]="table">
      @for (c of cards(); track c.id; let i = $index) {
        <li role="presentation" [style.transform]="places()[i].transform" [class.away]="places()[i].away" [style.--i]="i">
          <button
            type="button" role="radio" [attr.aria-checked]="c.id === chosen()" [attr.aria-label]="label(c)" [title]="c.name"
            [tabindex]="i === door() ? 0 : -1" (click)="touch(c)"
          ><arcana-card-face [cardId]="c.id" [name]="c.name" /></button>
        </li>
      }
    </ol>
    @for (side of sides(); track side.way) {
      @if (side.more) {
        <button type="button" class="plate more" [class.right]="side.way > 0" [attr.aria-label]="side.label" (pointerdown)="$event.stopPropagation()" (click)="slide(side.way)">
          <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M9 0H-8M-2-7-9 0-2 7" /></svg><span>Mais {{ side.more }} {{ side.more > 1 ? "cartas" : "carta" }}</span>
        </button>
      }
    }
  `,
  styles: `
    :host { --tall: calc(var(--fan) * 1.875); --raise: calc(var(--tall) * .13); position: relative; display: block; height: calc(var(--tall) * .74 + var(--raise)); perspective-origin: 50% 0; touch-action: pan-y; cursor: grab; user-select: none; }
    :host(.dragging) { cursor: grabbing; }
    ol { position: absolute; left: 50%; top: var(--raise); width: 0; height: 0; transform-origin: 0 0; margin: 0; padding: 0; list-style: none; }
    li { position: absolute; left: calc(var(--fan) / -2); width: var(--fan); height: var(--tall); margin: 0; transition: transform .45s cubic-bezier(.2, .7, .2, 1); animation: deal .5s cubic-bezier(.2, .7, .2, 1) backwards; animation-delay: calc(var(--i) * 14ms); }
    :host(.dragging) li { transition: none; }
    .away { visibility: hidden; }
    @keyframes deal { from { translate: 0 60%; } }
    li { transform-origin: 50% 0; }
    li button { display: block; width: 100%; padding: 0; border: 0; border-radius: 9px; background: none; cursor: inherit; }
    arcana-card-face { filter: saturate(.7) brightness(.8) drop-shadow(-3px 3px 3px #0009); transition: translate .22s ease-out, filter .22s; pointer-events: none; }
    [aria-checked="true"] arcana-card-face { translate: 0 calc(var(--raise) * -.92); filter: saturate(.78) brightness(1.2) drop-shadow(0 0 5px #e6c88a88) drop-shadow(-3px 5px 4px #000b); }
    @media (hover: hover) { :host(:not(.dragging)) li button:hover:not([aria-checked="true"]) arcana-card-face { translate: 0 calc(var(--raise) * -.55); filter: saturate(.74) brightness(1); } }
    li button:focus-visible { outline: none; }
    li button:focus-visible arcana-card-face { outline: 2px solid var(--focus); outline-offset: 2px; border-radius: 9px; }
    /* What is beyond each end of the fan, in sight and within reach of a touch. */
    .more { position: absolute; z-index: 2; bottom: 14px; left: 18px; display: flex; align-items: center; gap: 9px; }
    .more svg { width: 15px; overflow: visible; fill: none; stroke: currentColor; stroke-width: 2.4; }
    .right { left: auto; right: 18px; flex-direction: row-reverse; }
    .right svg { rotate: 180deg; }
    @media (prefers-reduced-motion: reduce) { li { transition: none; animation: none; } arcana-card-face { transition: none; } }
  `,
  host: {
    "[style.perspective.px]": "eye()",
    "[class.dragging]": "dragging()",
    "(pointerdown)": "press($event)",
    "(pointermove)": "move($event)",
    "(pointerup)": "letGo()",
    "(pointercancel)": "letGo()",
    "(wheel)": "wheel($event)",
  },
})
export class CardFanComponent {
  readonly cards = input.required<readonly Card[]>();
  readonly chosen = input.required<string>();
  readonly choose = output<Card>();
  readonly table = `rotateX(${LEAN}deg)`;
  readonly dragging = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly size = signal({ width: 0, card: 0 }, { equal: (a, b) => a.width === b.width && a.card === b.card });
  readonly eye = computed(() => this.size().card * EYE);
  /** The circle on which the cards lie, and how many steps of it are seen. */
  private readonly arc = computed(() => {
    const { width, card } = this.size();
    const room = Math.max(width - card * 0.9, card) / 2, step = card * STEP || 1;
    const drop = Math.min(card * 1.875 * DROP.ofCard, room * DROP.ofHalf) || 1;
    // The ends of the fan are nearer, so they look wider than they are.
    const half = room / nearness(drop, this.eye());
    return { half, step, radius: (half * half + drop * drop) / (2 * drop), seen: (half * 2) / step };
  });
  /** The card, or the place between two cards, that is in the middle; each part of the deck starts from its first. */
  private readonly wanted = linkedSignal<readonly Card[], number>({ source: this.cards, computation: () => 0 });
  private readonly middle = computed(() => this.within(this.wanted()));
  readonly places = computed(() => this.cards().map((_, i) => {
    const { x, y, angle } = this.onArc(i);
    return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg)`, away: Math.abs(i - this.middle()) > this.arc().seen / 2 + 2 };
  }));
  /** The card that the keyboard reaches: the chosen one or, when it slid out of sight, the one in the middle. */
  readonly door = computed(() => {
    const at = this.cards().findIndex((c) => c.id === this.chosen());
    return at >= 0 && !this.places()[at].away ? at : Math.round(this.middle());
  });

  /** How many cards are beyond each end, and how the button that brings them is called. */
  readonly sides = computed(() => {
    const edge = this.arc().seen / 2, middle = this.middle(), last = this.cards().length - 1;
    const side = (way: number, room: number) => {
      const more = Math.max(Math.ceil(room - edge - 0.01), 0);
      return { way, more, label: `Ver mais ${more} ${more > 1 ? "cartas" : "carta"} à ${way > 0 ? "direita" : "esquerda"}` };
    };
    return [side(-1, middle), side(1, last - middle)];
  });

  constructor() {
    const watch = new ResizeObserver(() => this.measure());
    watch.observe(this.host);
    inject(DestroyRef).onDestroy(() => watch.disconnect());
    // A card chosen from elsewhere comes into sight, and takes the focus when it was in the fan.
    effect(() => {
      const at = this.cards().findIndex((c) => c.id === this.chosen());
      this.size();
      if (at >= 0) untracked(() => this.show(at));
      if (this.host.contains(document.activeElement)) setTimeout(() => this.host.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true }));
    });
  }
  label(card: Card) {
    const numeral = numeralOf(card.id);
    return numeral === "✦" ? card.name : `${numeral}, ${card.name}`;
  }
  private measure() {
    this.size.set({ width: this.host.clientWidth, card: this.host.querySelector("li")?.offsetWidth ?? 0 });
  }
  private onArc(i: number) {
    const { step, radius } = this.arc(), a = ((i - this.middle()) * step) / radius;
    return { x: radius * Math.sin(a), y: radius * (1 - Math.cos(a)), angle: (a * 180) / Math.PI };
  }
  private within(at: number) {
    const last = this.cards().length - 1, edge = this.arc().seen / 2;
    return last <= edge * 2 ? last / 2 : Math.min(Math.max(at, edge), last - edge);
  }
  private show(i: number) {
    const room = Math.max(this.arc().seen / 2 - 0.5, 0), middle = this.middle();
    if (Math.abs(i - middle) > room) this.wanted.set(this.within(i - Math.sign(i - middle) * room));
  }
  /** Brings the cards beyond one end, and leaves one of those in sight as a guide. */
  slide(way: number) {
    this.wanted.set(this.within(this.middle() + way * Math.max(this.arc().seen - 1, 1)));
  }
  /** Where a card lies on the screen, raised as the chosen one is. Without the card, the middle of the fan. */
  slot(id: string): Slot {
    const box = this.host.getBoundingClientRect(), card = this.size().card, tall = card * 1.875;
    const i = this.cards().findIndex((c) => c.id === id);
    const { x, y, angle } = i < 0 ? { x: 0, y: 0, angle: 0 } : this.onArc(i);
    // The same view of the table that the style has: what is nearer is larger.
    const turn = (angle * Math.PI) / 180, lean = (LEAN * Math.PI) / 180;
    const across = x - (Math.sin(turn) * tall) / 2, along = y + (Math.cos(turn) * tall) / 2, edge = tall * 0.13;
    const near = nearness(along, this.eye());
    return { x: box.left + box.width / 2 + across * near, y: box.top + (edge + along * Math.cos(lean)) * near, angle, lean: LEAN, width: card * near, eye: this.eye() };
  }

  private pull?: { x: number; from: number; last: number; at: number; speed: number };
  private dragged = false;
  press(e: PointerEvent) {
    this.dragged = false;
    if (e.isPrimary && !e.button) this.pull = { x: e.clientX, from: this.middle(), last: e.clientX, at: e.timeStamp, speed: 0 };
  }
  move(e: PointerEvent) {
    const pull = this.pull;
    if (!pull) return;
    if (!this.dragging()) {
      if (Math.abs(e.clientX - pull.x) < DRAG) return;
      this.dragged = true;
      this.dragging.set(true);
      this.host.setPointerCapture(e.pointerId);
    }
    const time = e.timeStamp - pull.at;
    if (time > 0) pull.speed = (e.clientX - pull.last) / time;
    pull.last = e.clientX;
    pull.at = e.timeStamp;
    this.wanted.set(this.within(pull.from - (e.clientX - pull.x) / this.arc().step));
  }
  letGo() {
    const pull = this.pull;
    this.pull = undefined;
    if (!this.dragging()) return;
    this.dragging.set(false);
    if (pull) this.wanted.set(this.within(this.middle() - (pull.speed * GLIDE_MS) / this.arc().step));
  }
  wheel(e: WheelEvent) {
    const way = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const to = this.within(this.middle() + (e.deltaMode ? way * 16 : way) / this.arc().step);
    // At the end of the fan the wheel goes back to the page.
    if (e.ctrlKey || to === this.middle()) return;
    e.preventDefault();
    this.wanted.set(to);
  }
  touch(card: Card) {
    if (!this.dragged) this.choose.emit(card);
  }
}
