import { Component, inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { ArcanaService } from "./core/api/arcana.service";
import { BrowserService } from "./features/legal/browser.service";
import { WelcomeComponent } from "./features/news/welcome.component";
const VISIT_KEY = "arcana.visit";
@Component({
  selector: "arcana-root",
  standalone: true,
  imports: [RouterOutlet, WelcomeComponent],
  template: "<router-outlet />@defer (when signedIn()) { <arcana-welcome /> }",
})
export class AppComponent {
  readonly signedIn: () => boolean;
  constructor() {
    const api = inject(ArcanaService);
    this.signedIn = api.signedIn;
    if (api.signedIn()) void api.profile().catch(() => {});
    if (inject(BrowserService).counted()) void this.visit(api);
  }
  /** Tells the house, once a day, that someone came. Only the day stays in this browser. */
  private async visit(api: ArcanaService) {
    const today = new Date().toLocaleDateString("sv");
    const tell = async () => {
      if (localStorage.getItem(VISIT_KEY) === today) return;
      await api.request("/visits", "POST", undefined, undefined, false);
      localStorage.setItem(VISIT_KEY, today);
    };
    try {
      // Of the tabs that open together only one counts. Waiting would not be enough: what a tab writes takes a moment to reach the others.
      await (navigator.locks ? navigator.locks.request(VISIT_KEY, { ifAvailable: true }, (turn) => (turn ? tell() : undefined)) : tell());
    } catch {
      // A visit that was not counted changes nothing for the person.
    }
  }
}
