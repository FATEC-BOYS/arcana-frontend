import { inject, Injectable, signal } from "@angular/core";
import { ArcanaService, errorText } from "../api/arcana.service";
import { Drafts } from "./unsaved-changes.guard";

/** Signs out of this device; the bar and the menu share the same attempt. */
@Injectable({ providedIn: "root" })
export class SignOutService {
  private readonly api = inject(ArcanaService);
  private readonly drafts = inject(Drafts);
  readonly busy = signal(false);
  readonly error = signal("");
  async leave() {
    if (this.busy() || !this.drafts.mayLeave()) return;
    this.busy.set(true);
    this.error.set("");
    this.drafts.discard(true);
    try {
      await this.api.logout(false);
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.drafts.discard(false);
      this.busy.set(false);
    }
  }
}
