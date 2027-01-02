import { Component, inject } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { OrderReviewComponent } from "./order-review.component";
import { OrdersService, ticketOf } from "./orders.service";

/** Where the link of the seller arrives. Once the administration has its phone, the order opens there. */
@Component({
  standalone: true,
  imports: [OrderReviewComponent],
  template: `<section><arcana-order-review [desk]="desk" (refused)="inside()" /></section>`,
  styles: `section { max-width: 760px; margin: auto; padding: 40px 12px 60px; }`,
})
export class ReleasePage {
  private readonly router = inject(Router);
  private readonly ticket = ticketOf(inject(ActivatedRoute).snapshot.fragment);
  readonly desk = inject(OrdersService).bySeller(this.ticket);

  inside() {
    void this.router.navigate(["/app/administracao"], { queryParams: { pedido: this.ticket.id }, replaceUrl: true });
  }
}
