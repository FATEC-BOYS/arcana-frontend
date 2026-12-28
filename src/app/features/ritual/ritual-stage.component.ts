import { Component, ElementRef, effect, inject, input, output, viewChild } from "@angular/core";
import type { ChartData } from "../../core/api/models";
import type { Host, Mood } from "../../shared/host/host.service";
import { SkyWheelComponent } from "../../shared/sky/sky-wheel.component";

export type Scene = "salon" | "observatory";
export type Shot = "title" | "talk" | "table" | "card" | "sky";
/** Small gestures that accompany a change of expression. */
const GESTURES: Record<Mood, { frames: Keyframe[]; ms: number }> = {
  smile: { frames: [{ transform: "none" }, { transform: "translateY(6px)" }, { transform: "none" }], ms: 700 },
  surprised: { frames: [{ transform: "none" }, { transform: "translateY(-16px) scale(1.012)" }, { transform: "none" }], ms: 480 },
  serious: { frames: [{ transform: "none" }, { transform: "translateY(5px)" }, { transform: "none" }], ms: 1100 },
  thoughtful: { frames: [{ transform: "none" }, { transform: "translateY(9px) rotate(-.5deg)" }, { transform: "none" }], ms: 1500 },
};
const PETALS = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 5) % 100,
  size: 11 + ((i * 7) % 12),
  fall: 10 + ((i * 5) % 9),
  delay: -((i * 3.7) % 18),
}));

const STARS = Array.from({ length: 22 }, (_, i) => ({
  left: 20 + ((i * 29) % 62),
  top: 6 + ((i * 17) % 52),
  size: 5 + ((i * 7) % 9),
  delay: -((i * 1.3) % 5),
}));

/** Layered 2D stage: painted scenery, the host and the cards, each one moving on its own. */
@Component({
  selector: "ritual-stage",
  standalone: true,
  imports: [SkyWheelComponent],
  templateUrl: "./ritual-stage.component.html",
  styleUrl: "./ritual-stage.component.css",
  host: { "aria-hidden": "true", "[class]": "'shot-' + shot() + ' at-' + scene()", "(document:pointermove)": "lean($event)" },
})
export class RitualStageComponent {
  readonly shot = input.required<Shot>();
  readonly scene = input<Scene>("salon");
  readonly focus = input(0);
  /** Chart shown in the sky shot, and the planet being talked about. */
  readonly chart = input<ChartData>();
  readonly lit = input("");
  readonly mood = input.required<Mood>();
  readonly host = input.required<Host>();
  /** Image of the face of each dealt card. */
  readonly cards = input<string[]>([]);
  readonly flipped = input(0);
  readonly calling = input(-1);
  readonly pick = output<void>();
  readonly petals = PETALS;
  readonly stars = STARS;
  readonly moods: Mood[] = ["smile", "surprised", "thoughtful", "serious"];
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly figure = viewChild.required<ElementRef<HTMLElement>>("figure");
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor() {
    effect(() => {
      const { frames, ms } = GESTURES[this.mood()];
      if (!this.still) this.figure().nativeElement.animate(frames, { duration: ms, easing: "ease-in-out" });
    });
  }
  /** The layers slide at different speeds as the pointer moves, which gives the painting depth. */
  lean(e: PointerEvent) {
    if (this.still || e.pointerType === "touch") return;
    this.root.style.setProperty("--px", String((e.clientX / innerWidth) * 2 - 1));
    this.root.style.setProperty("--py", String((e.clientY / innerHeight) * 2 - 1));
  }
}
