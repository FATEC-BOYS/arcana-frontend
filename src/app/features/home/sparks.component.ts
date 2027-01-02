import { afterNextRender, Component, DestroyRef, ElementRef, inject, viewChild } from "@angular/core";

interface Spark {
  x: number;
  y: number;
  dx: number;
  dy: number;
  radius: number;
  life: number;
  fade: number;
}

/** Embers that rise from the candles, and the burst of the card being turned. */
@Component({
  selector: "arcana-sparks",
  standalone: true,
  template: "<canvas #canvas></canvas>",
  styles: ":host { position: absolute; inset: 0; pointer-events: none; } canvas { width: 100%; height: 100%; }",
  host: { "aria-hidden": "true" },
})
export class SparksComponent {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>("canvas");
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private sparks: Spark[] = [];
  private frame = 0;

  constructor() {
    if (!this.still) afterNextRender(() => this.start());
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
  }
  burst(x: number, y: number) {
    if (this.still) return;
    for (let i = 0; i < 90; i++) {
      const angle = Math.random() * Math.PI * 2, speed = 2 + Math.random() * 7;
      this.sparks.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, radius: 1 + Math.random() * 2.6, life: 1, fade: 0.012 });
    }
  }
  private start() {
    const canvas = this.canvas().nativeElement;
    const c = canvas.getContext("2d");
    if (!c) return;
    const draw = () => {
      if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
        canvas.width = innerWidth;
        canvas.height = innerHeight;
      }
      c.clearRect(0, 0, canvas.width, canvas.height);
      if (Math.random() < 0.22)
        this.sparks.push({ x: Math.random() * innerWidth, y: innerHeight + 5, dx: (Math.random() - 0.5) * 0.3, dy: -0.25 - Math.random() * 0.7, radius: 0.6 + Math.random() * 1.8, life: 1, fade: 0.0016 });
      this.sparks = this.sparks.filter((s) => s.life > 0);
      c.fillStyle = "#ffcf7a";
      c.shadowColor = "#ff9d3c";
      c.shadowBlur = 8;
      for (const s of this.sparks) {
        s.x += s.dx;
        s.y += s.dy;
        s.life -= s.fade;
        c.globalAlpha = Math.max(0, s.life) * 0.85;
        c.beginPath();
        c.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        c.fill();
      }
      this.frame = requestAnimationFrame(draw);
    };
    draw();
  }
}
