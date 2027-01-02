import { Injectable, signal } from "@angular/core";
import { KEPT } from "./storage.list";

const VISIT = "arcana.visit", UNCOUNTED = "arcana.uncounted";

/** The choices of a person about what stays in this browser. */
@Injectable({ providedIn: "root" })
export class BrowserService {
  /** The browser itself asks not to be followed (Global Privacy Control). */
  readonly asked = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  readonly counted = signal(!this.asked && !this.read(UNCOUNTED));
  readonly erased = signal(false);

  count(yes: boolean) {
    this.counted.set(yes);
    try {
      if (yes) return localStorage.removeItem(UNCOUNTED);
      localStorage.setItem(UNCOUNTED, "1");
      localStorage.removeItem(VISIT);
    } catch {
      /* Without storage there is nothing to keep, and no visit is counted either. */
    }
  }
  /** Everything but the way into the account and the wish not to be counted. */
  erase() {
    try {
      for (const { key, where } of KEPT) if (where === "localStorage" && key !== UNCOUNTED) localStorage.removeItem(key);
    } catch {
      /* Nothing was kept. */
    }
    this.erased.set(true);
  }
  private read(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
}
