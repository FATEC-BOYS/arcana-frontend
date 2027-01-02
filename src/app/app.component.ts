import { Component, inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { ArcanaService } from "./core/api/arcana.service";
const VISIT_KEY = "arcana.visit";
@Component({
  selector: "arcana-root",
  standalone: true,
  imports: [RouterOutlet],
  template: "<router-outlet />",
})
export class AppComponent {
  constructor() {
    const api = inject(ArcanaService);
    if (api.signedIn()) void api.profile().catch(() => {});
    void this.visit(api);
  }
  /** Tells the house, once a day, that someone came. Only the day stays in this browser. */
  private async visit(api: ArcanaService) {
    const today = new Date().toLocaleDateString("sv");
    try {
      if (localStorage.getItem(VISIT_KEY) === today) return;
      await api.request("/visits", "POST", undefined, undefined, false);
      localStorage.setItem(VISIT_KEY, today);
    } catch {
      // A visit that was not counted changes nothing for the person.
    }
  }
}
