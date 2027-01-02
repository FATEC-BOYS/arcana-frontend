import { inject, Injectable } from "@angular/core";
import { ArcanaService } from "../../core/api/arcana.service";

/** What changed in the site, written in `novidades/` along with each change. */
export interface News { id: string; title: string; text: string[] }

@Injectable({ providedIn: "root" })
export class NewsService {
  private readonly api = inject(ArcanaService);
  private list?: Promise<News[]>;

  /** From the newest to the oldest. */
  all() {
    return (this.list ??= fetch("/novidades.json").then((r) => (r.ok ? (r.json() as Promise<News[]>) : Promise.reject(new Error("news")))).catch((e) => {
      this.list = undefined;
      throw e;
    }));
  }
  /** What the person has not read yet. Who never read any sees only the last one, and not the whole past. */
  async unread(seen: string | null) {
    const all = await this.all();
    return seen ? all.filter((n) => n.id > seen) : all.slice(0, 1);
  }
  async mark(id: string) {
    await this.api.request("/me/news", "POST", { seen: id });
    this.api.user.update((user) => user && { ...user, news_seen: id });
  }
  /** For who has just arrived nothing is new. */
  async catchUp() {
    try {
      const [last] = await this.all();
      if (last) await this.mark(last.id);
    } catch (e) {
      console.warn("The news could not be marked", e);
    }
  }
}
