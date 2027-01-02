import { afterNextRender, Component, computed, DestroyRef, inject, signal } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import qrcode from "qrcode-generator";
import { ApiError, ArcanaService, errorText } from "../../core/api/arcana.service";
import { TicketComponent } from "../../shared/ui/ticket.component";
import { Order, OrdersService, price, ticketOf } from "./orders.service";
import { FileKind, FILES, handOver } from "./sky-press";
import { SkyPreviewComponent } from "./sky-preview.component";

/** How often the page asks whether the payment was found. */
const ASK_MS = 20_000;
/** Dots around the code, as the readers ask for. */
const QUIET = 4;
const day = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

/** An order of a frame: the Pix to pay, the wait, and the file. Whoever holds the link holds the order, until it expires; the account keeps it for good. */
@Component({
  standalone: true,
  imports: [RouterLink, SkyPreviewComponent, TicketComponent],
  templateUrl: "./order.page.html",
  styleUrl: "./order.page.css",
})
export class OrderPage {
  readonly price = price;
  readonly files = FILES;
  /** The file that the server is drawing now. */
  readonly drawing = signal("");
  readonly order = signal<Order | null>(null);
  readonly error = signal("");
  readonly lost = signal(false);
  /** The link is from an order, but its time ended. */
  readonly late = signal(false);
  readonly renewed = signal(false);
  readonly busy = signal(false);
  readonly copied = signal(false);
  private readonly orders = inject(OrdersService);
  private readonly route = inject(ActivatedRoute).snapshot;
  readonly signedIn = inject(ArcanaService).signedIn;
  private readonly ticket = ticketOf(this.route.fragment);
  /** The order was opened from the account. */
  readonly kept = this.route.paramMap.get("id");
  private readonly door = this.kept ? this.orders.byAccount(this.kept) : this.orders.byLink(this.ticket);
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
    const timer = setInterval(() => ["held", "checking"].includes(this.order()?.status ?? "") && !document.hidden && void this.load(), ASK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
  async load() {
    if (!this.kept && (!this.ticket.id || !this.ticket.key)) return this.lost.set(true);
    try {
      const order = await this.door.open();
      // The same recipe keeps the same drawing on the wall.
      this.order.update((old) => ({ ...order, recipe: old?.recipe ?? order.recipe }));
      this.error.set("");
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      // An account without the e-mail confirmed is told about it on the page of the purchases.
      if (status === 404 || status === 403) this.lost.set(true);
      else if (status === 410) this.expire();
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
      // The page stayed open longer than the link lasted.
      if (e instanceof ApiError && e.status === 410) return this.expire();
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
  private expire() {
    this.order.set(null);
    this.late.set(true);
  }
  renew() {
    return this.perform(async () => {
      await this.orders.renew(this.ticket);
      this.renewed.set(true);
    });
  }
  until = (seconds: number) => day.format(new Date(seconds * 1000));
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
      const order = await this.door.paid();
      this.order.update((old) => ({ ...order, recipe: old?.recipe ?? order.recipe }));
    });
  }
  download(kind: FileKind) {
    return this.perform(async () => {
      const order = this.order();
      if (order?.status !== "released") return;
      this.drawing.set(kind.key);
      try {
        await handOver(await this.door.file(kind.key), `arcana-quadro-${order.recipe.date}-${kind.end}`);
      } finally {
        this.drawing.set("");
      }
    });
  }
}
