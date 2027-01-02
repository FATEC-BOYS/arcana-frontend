import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, signal, viewChild } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import qrcode from "qrcode-generator";
import { ApiError, errorText } from "../../core/api/arcana.service";
import { TicketComponent } from "../../shared/ui/ticket.component";
import { Order, OrdersService, price, ticketOf } from "./orders.service";
import { handOver, PRINT, SkyPress } from "./sky-press";

/** How often the page asks whether the payment was found. */
const ASK_MS = 20_000;
/** Dots around the code, as the readers ask for. */
const QUIET = 4;

/** An order of a frame: the Pix to pay, the wait, and the file. Whoever holds the link holds the order. */
@Component({
  standalone: true,
  imports: [RouterLink, TicketComponent],
  templateUrl: "./order.page.html",
  styleUrl: "./order.page.css",
})
export class OrderPage {
  readonly price = price;
  readonly print = PRINT;
  readonly order = signal<Order | null>(null);
  readonly error = signal("");
  readonly lost = signal(false);
  readonly busy = signal(false);
  readonly copied = signal(false);
  private readonly orders = inject(OrdersService);
  private readonly press = inject(SkyPress);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>("canvas");
  private readonly ticket = ticketOf(inject(ActivatedRoute).snapshot.fragment);
  readonly steps = [["waiting", "Pagar"], ["checking", "Conferir"], ["released", "Receber"]] as const;
  readonly step = computed(() => this.steps.findIndex(([status]) => status === this.order()?.status));
  /** The code as one path of squares, sharp in any size. */
  readonly code = computed(() => {
    const text = this.order()?.pix?.code;
    if (!text) return null;
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { d, box: `${-QUIET} ${-QUIET} ${n + QUIET * 2} ${n + QUIET * 2}` };
  });

  constructor() {
    afterNextRender(() => void this.load());
    const timer = setInterval(() => this.order()?.status === "checking" && !document.hidden && void this.load(), ASK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    effect(() => {
      const canvas = this.canvas()?.nativeElement, recipe = this.order()?.recipe;
      if (canvas && recipe) this.press.load().then((m) => this.press.draw(canvas, Math.round(canvas.clientWidth * devicePixelRatio), recipe, m)).catch((e) => console.warn("The frame could not be drawn", e));
    });
  }
  async load() {
    if (!this.ticket.id || !this.ticket.key) return this.lost.set(true);
    try {
      const order = await this.orders.open(this.ticket);
      // The same recipe keeps the same drawing on the wall.
      this.order.update((old) => ({ ...order, recipe: old?.recipe ?? order.recipe }));
      this.error.set("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) this.lost.set(true);
      else this.error.set(errorText(e));
    }
  }
  private async perform(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set("");
    try {
      await action();
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
  async copy(field: HTMLInputElement) {
    try {
      await navigator.clipboard.writeText(field.value);
      this.copied.set(true);
    } catch {
      // Without permission to copy, the code stays selected for the person to do it.
      field.select();
    }
  }
  paid() {
    return this.perform(async () => {
      const order = await this.orders.paid(this.ticket);
      this.order.update((old) => ({ ...order, recipe: old?.recipe ?? order.recipe }));
    });
  }
  download() {
    return this.perform(async () => {
      const order = this.order();
      if (order?.status === "released") await handOver(await this.press.print(order.recipe), `arcana-quadro-${order.recipe.date}-30x40cm.jpg`);
    });
  }
}
