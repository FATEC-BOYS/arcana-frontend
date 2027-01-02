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
  /** When the link stops working, in seconds. Before the release it has no end. */
  link_expires: number | null;
}
export interface Ticket { id: string; key: string }
/** What was bought with the e-mail of the account. Without the confirmation the list comes empty. */
export interface Purchases { email_confirmed: boolean; orders: Pick<Order, "id" | "number" | "status" | "recipe">[] }
/** A way into one order: by its link, or by the account of who bought it. */
export interface Door { open(): Promise<Order>; paid(): Promise<Order>; file(file: FileKind["key"]): Promise<Blob> }
/** What the seller sees of an order. */
export interface Review { id: string; number: number; price_cents: number; email: string; title: string; status: Order["status"]; pix_id: string; created_at: number }
/** What the seller does with one order: by the link of the mail, or in the administration. */
export type Desk = Record<"review" | "approve" | "release" | "refund", () => Promise<Review>>;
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
  /** The clean file is drawn by the server only for a released order. */
  byLink = (ticket: Ticket): Door => ({
    open: () => this.api.request<Order>("/orders/open", "POST", ticket, undefined, false),
    paid: () => this.api.request<Order>("/orders/paid", "POST", ticket, undefined, false),
    file: (file) => this.api.picture("/orders/file", { ...ticket, file }),
  });
  byAccount = (id: string): Door => {
    const path = "/orders/mine/" + encodeURIComponent(id);
    return {
      open: () => this.api.request<Order>(path),
      paid: () => this.api.request<Order>(path + "/paid", "POST"),
      file: (file) => this.api.picture(path + "/file", { file }, undefined, true),
    };
  };
  mine = () => this.api.request<Purchases>("/orders/mine");
  /** Another link goes to the e-mail of the order, in place of the one that expired. */
  renew = (ticket: Ticket) => this.api.request("/orders/renew", "POST", ticket, undefined, false);
  bySeller = (ticket: Ticket): Desk => {
    const ask = (what: string) => () => this.api.request<Review>("/orders/" + what, "POST", ticket, undefined, false);
    return { review: ask("review"), approve: ask("approve"), release: ask("release"), refund: ask("refund") };
  };
}
