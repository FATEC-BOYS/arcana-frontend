import { afterNextRender, Component, computed, DestroyRef, inject, signal } from "@angular/core";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { ApiError, errorText } from "../../core/api/arcana.service";
import { qrPath } from "../../shared/ui/qr";
import { TicketComponent } from "../../shared/ui/ticket.component";
import { TornPaperComponent } from "../../shared/ui/torn-paper.component";
import { OrderReviewComponent } from "../night-frame/order-review.component";
import { Order, price } from "../night-frame/orders.service";
import { Access, AdminService, Invitation, Sales } from "./admin.service";

const moment = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const hour = new Intl.DateTimeFormat("pt-BR", { timeStyle: "short" });
const SAYS: Record<Order["status"], string> = {
  held: "Espera sua aprovação", waiting: "Espera o Pix", checking: "Confira o Pix", released: "Vendido", refunded: "Devolvido",
};
/** In the order of what asks for attention. */
const PARTS: [Order["status"], string][] = [["checking", "Para conferir"], ["held", "Para aprovar"], ["waiting", "Sem pagar"], ["refunded", "Devolvidos"]];

/** Where who runs the house enters, with the account and a code of the phone, and sees what was sold. */
@Component({
  standalone: true,
  imports: [OrderReviewComponent, RouterLink, TicketComponent, TornPaperComponent],
  templateUrl: "./admin.page.html",
  styleUrl: "./admin.page.css",
})
export class AdminPage {
  readonly price = price;
  readonly says = SAYS;
  private readonly admin = inject(AdminService);
  private readonly router = inject(Router);
  private closing?: ReturnType<typeof setTimeout>;
  readonly access = signal<Access | null>(null);
  readonly invitation = signal<Invitation | null>(null);
  /** The kept codes, which the server tells only once. */
  readonly codes = signal<string[]>([]);
  readonly sales = signal<Sales | null>(null);
  /** The order on the desk, which may come from the link of a mail. */
  readonly chosen = signal(inject(ActivatedRoute).snapshot.queryParamMap.get("pedido"));
  readonly desk = computed(() => {
    const id = this.chosen();
    return id ? this.admin.desk(id) : null;
  });
  readonly unconfirmed = signal(false);
  readonly copied = signal(false);
  readonly busy = signal(false);
  readonly error = signal("");
  readonly picture = computed(() => {
    const invitation = this.invitation();
    return invitation && qrPath(invitation.uri);
  });
  /** In groups of four, easier to type on the phone. */
  readonly secret = computed(() => this.invitation()?.secret.match(/.{1,4}/g)?.join(" ") ?? "");
  readonly sold = computed(() => this.total("released"));
  readonly parts = computed(() => PARTS.map(([status, name]) => ({ name, ...this.total(status) })).filter((part) => part.count));
  readonly when = (seconds: number) => moment.format(new Date(seconds * 1000));
  readonly until = (seconds: number) => hour.format(new Date(seconds * 1000));

  constructor() {
    afterNextRender(() => void this.load());
    inject(DestroyRef).onDestroy(() => clearTimeout(this.closing));
  }
  /** What was sold never stays on the screen of an administration that closed. */
  private async show(access: Access) {
    clearTimeout(this.closing);
    this.access.set(access);
    if (access.status !== "open") return this.sales.set(null);
    this.closing = setTimeout(() => this.close(), Math.max(0, access.until! * 1000 - Date.now()));
    this.sales.set(await this.admin.sales());
  }
  back() {
    this.chosen.set(null);
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
    return this.load();
  }
  /** Here and now, also without a connection: the server already refuses. */
  close() {
    clearTimeout(this.closing);
    this.sales.set(null);
    this.access.set({ status: "code", until: null, recovery_left: 0 });
  }
  private total(status: Order["status"]) {
    return this.sales()?.totals.find((x) => x.status === status) ?? { count: 0, cents: 0 };
  }
  load() {
    return this.run(async () => this.show(await this.admin.access()));
  }
  invite(event: Event, password: string) {
    event.preventDefault();
    return this.run(async () => this.invitation.set(await this.admin.invite(password)));
  }
  confirm(event: Event, code: string) {
    event.preventDefault();
    return this.run(async () => {
      this.codes.set((await this.admin.confirm(code)).codes);
      this.invitation.set(null);
    });
  }
  async copy() {
    try {
      await navigator.clipboard.writeText(this.codes().join("\n"));
      this.copied.set(true);
    } catch {
      this.error.set("Não foi possível copiar. Anote os códigos à mão.");
    }
  }
  kept() {
    this.codes.set([]);
    return this.load();
  }
  enter(event: Event, code: string) {
    event.preventDefault();
    return this.run(async () => this.show(await this.admin.enter(code)));
  }
  leave() {
    return this.run(async () => {
      await this.admin.leave();
      await this.show(await this.admin.access());
    });
  }
  private async run(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set("");
    try {
      await action();
    } catch (e) {
      const detail = e instanceof ApiError ? e.detail : null;
      // For any other account this address does not exist.
      if (e instanceof ApiError && e.status === 404) void this.router.navigate(["/app/diario"], { replaceUrl: true });
      else if (detail === "email_not_confirmed") this.unconfirmed.set(true);
      else if (detail === "admin_closed") this.close();
      else this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
