import { inject, Injectable } from "@angular/core";
import { ArcanaService } from "../../core/api/arcana.service";
import { FileKind, Recipe } from "./sky-press";

/** What is for sale today. Price and deadline come from the settings of the server. */
export interface Offer { available: boolean; price_cents: number; hours: number }
export interface Order {
  id: string; number: number; price_cents: number; hours: number; email: string; recipe: Recipe;
  status: /** The seller looks at it before any payment. */ "held" | /** The Pix was not sent yet. */ "waiting" | /** The person says that it was. */ "checking" |
    "released" | /** The money went back, and there is no file any more. */ "refunded";
  pix: { code: string; receiver: string } | null;
}
export interface Ticket { id: string; key: string }
/** What the seller sees of an order. */
export interface Review { number: number; price_cents: number; email: string; title: string; status: Order["status"]; pix_id: string; created_at: number }
/** The link of an order ends in `#id.key`, a part that never reaches the logs of a server. */
export function ticketOf(fragment: string | null): Ticket {
  const [id = "", key = ""] = (fragment ?? "").split(".");
  return { id, key };
}

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const price = (cents: number) => money.format(cents / 100);

@Injectable({ providedIn: "root" })
export class OrdersService {
  private readonly api = inject(ArcanaService);
  offer = () => this.api.request<Offer>("/orders/offer", "GET", undefined, undefined, false);
  create = (email: string, recipe: Recipe, captcha?: string) =>
    this.api.request<Order & { key: string }>("/orders", "POST", { email, recipe, ...(captcha ? { captcha_token: captcha } : {}) }, undefined, false);
  open = (ticket: Ticket) => this.api.request<Order>("/orders/open", "POST", ticket, undefined, false);
  /** A clean file, which the server draws only for a released order. */
  file = (ticket: Ticket, file: FileKind["key"]) => this.api.picture("/orders/file", { ...ticket, file });
  review = (ticket: Ticket) => this.api.request<Review>("/orders/review", "POST", ticket, undefined, false);
  release = (ticket: Ticket) => this.api.request<Review>("/orders/release", "POST", ticket, undefined, false);
  approve = (ticket: Ticket) => this.api.request<Review>("/orders/approve", "POST", ticket, undefined, false);
  refund = (ticket: Ticket) => this.api.request<Review>("/orders/refund", "POST", ticket, undefined, false);
  paid = (ticket: Ticket) => this.api.request<Order>("/orders/paid", "POST", ticket, undefined, false);
}
