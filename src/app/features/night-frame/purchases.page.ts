import { afterNextRender, Component, inject, signal } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { ApiError, ArcanaService, errorText } from "../../core/api/arcana.service";
import { TicketComponent } from "../../shared/ui/ticket.component";
import { TornPaperComponent } from "../../shared/ui/torn-paper.component";
import { Order, OrdersService, Purchases } from "./orders.service";
import { SkyPreviewComponent } from "./sky-preview.component";

const day = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SAYS: Record<Order["status"], string> = {
  held: "Em análise", waiting: "Espera o Pix", checking: "Pix em análise", released: "Pronto para baixar", refunded: "Valor devolvido",
};

/** The frames bought with the e-mail of the account, on the wall. They only hang there after the e-mail is confirmed. */
@Component({
  standalone: true,
  imports: [RouterLink, SkyPreviewComponent, TicketComponent, TornPaperComponent],
  templateUrl: "./purchases.page.html",
  styleUrl: "./purchases.page.css",
})
export class PurchasesPage {
  readonly says = SAYS;
  readonly api = inject(ArcanaService);
  private readonly orders = inject(OrdersService);
  /** The link of the e-mail ends in `#token=`, which never reaches the logs of a server. */
  private token = new URLSearchParams(inject(ActivatedRoute).snapshot.fragment ?? "").get("token");
  readonly bought = signal<Purchases | null>(null);
  readonly busy = signal(false);
  readonly sent = signal(false);
  readonly error = signal("");

  constructor() {
    afterNextRender(() => void this.start());
  }
  night = (date: string) => day.format(new Date(date + "T00:00Z"));
  private async start() {
    if (this.token) await this.confirm(this.token);
    await this.load();
  }
  private async confirm(token: string) {
    this.token = null;
    history.replaceState(history.state, "", location.pathname);
    try {
      await this.api.request("/auth/confirm-email", "POST", { token });
    } catch (e) {
      this.error.set(
        e instanceof ApiError && e.status === 403 ? "Este link é de outra conta. Entre com o e-mail que recebeu a mensagem."
        : e instanceof ApiError && e.status === 400 ? "Este link venceu ou já foi usado." : errorText(e),
      );
    }
  }
  async load() {
    try {
      const [bought] = await Promise.all([this.orders.mine(), this.api.user() ?? this.api.profile()]);
      this.bought.set(bought);
      // An old link does not matter to who is already confirmed.
      if (bought.email_confirmed) this.error.set("");
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
  async send() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set("");
    try {
      await this.api.request("/auth/email-link", "POST");
      this.sent.set(true);
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
