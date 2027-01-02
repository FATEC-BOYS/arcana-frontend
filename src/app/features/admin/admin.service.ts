import { inject, Injectable } from "@angular/core";
import { ArcanaService } from "../../core/api/arcana.service";
import { Desk, Order, Review } from "../night-frame/orders.service";

/** What this session still needs to enter: to tie a phone, a code of it, or nothing. */
export interface Access { status: "setup" | "code" | "open"; until: number | null; recovery_left: number }
/** What the authenticator app reads from the picture, or takes typed. */
export interface Invitation { secret: string; uri: string }
export interface Sales { totals: { status: Order["status"]; count: number; cents: number }[]; orders: Review[] }

/** The server answers 404 to everyone who does not run the house, and 403 before the second factor. */
@Injectable({ providedIn: "root" })
export class AdminService {
  private readonly api = inject(ArcanaService);
  access = () => this.api.request<Access>("/admin/access");
  invite = (password: string) => this.api.request<Invitation>("/admin/factor", "POST", { password });
  confirm = (code: string) => this.api.request<{ codes: string[] }>("/admin/factor/confirm", "POST", { code });
  enter = (code: string) => this.api.request<Access>("/admin/enter", "POST", { code });
  leave = () => this.api.request<void>("/admin/leave", "POST");
  sales = () => this.api.request<Sales>("/admin/orders");
  desk = (id: string): Desk => {
    const path = "/admin/orders/" + encodeURIComponent(id);
    const decide = (what: string) => () => this.api.request<Review>(path + "/" + what, "POST");
    return { review: () => this.api.request<Review>(path), approve: decide("approve"), release: decide("release"), refund: decide("refund") };
  };
}
