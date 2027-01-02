import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, signal, viewChild } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Chart, ChartItem, Reading } from "../../core/api/models";
import { UsageService } from "../../core/usage/usage.service";
import { SkyWatchComponent } from "../../shared/sky/sky-watch.component";
import { ClockTrouble, clockTrouble } from "../../shared/sky/birth";
import { PlaceFieldComponent } from "../../shared/sky/place-field.component";
import { Place } from "../../shared/sky/places.service";
import { linksFrom, linksOf, ofPlanet, planetName, signName } from "../../shared/sky/zodiac";
import { Offer, OrdersService, price } from "../night-frame/orders.service";
import { QUESTION_MAX, TextCountComponent } from "../../shared/ui/text-count.component";
function localDateISO(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const degree = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const PAGE_SIZE = 20;
/** Below this width the papers go under the watch instead of beside it. */
const BESIDE = "(min-width: 861px)";

@Component({
  standalone: true,
  imports: [SkyWatchComponent, TextCountComponent, PlaceFieldComponent, FormsModule, RouterLink, DatePipe],
  templateUrl: "./astrology.page.html",
  styleUrl: "./astrology.page.css",
})
export class AstrologyPage {
  readonly questionMax = QUESTION_MAX;
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  readonly usage = inject(UsageService);
  private readonly injector = inject(Injector);
  readonly chart = signal<Chart | null>(null);
  readonly history = signal<ChartItem[]>([]);
  readonly offset = signal(0);
  readonly busy = signal(false);
  readonly error = signal("");
  /** The planet that came closer in the watch. */
  readonly lit = signal("");
  date = "";
  time = "";
  unknown = false;
  readonly place = signal<Place | null>(null);
  /** What daylight saving did to the hour that was given. */
  readonly trouble = signal<ClockTrouble>(null);
  readonly planets = computed(() =>
    Object.entries(this.chart()?.data.planets ?? {}).map(([key, { sign, position }]) => ({ key, sign, at: degree.format(position) })),
  );
  /** The ties between the planets, or only those of the one that came closer. */
  readonly ties = computed(() => {
    const links = linksOf(this.chart()?.data), lit = this.lit();
    return lit ? linksFrom(lit, links).map((link) => ({ ...link, from: lit, to: link.other })) : links;
  });
  /** As many threads as the sheet shows without growing. They come from the strongest. */
  readonly shownTies = 8;
  /** The sheet shows the threads in place of the positions. */
  readonly threads = signal(false);
  /** The question before a chart is erased is open. */
  readonly leaving = signal(false);
  private readonly goodbye = viewChild.required<ElementRef<HTMLDialogElement>>("goodbye");
  readonly tied = computed(() => !!linksOf(this.chart()?.data).length);
  readonly pageSize = PAGE_SIZE;
  /** Width, in pixels, that the papers take from the watch. */
  readonly side = signal(0);
  private readonly papers = viewChild<ElementRef<HTMLElement>>("papers");
  question = "";
  key = "";
  today = localDateISO();
  private historyTicket = 0;
  /** The chart as a print for the wall, while the sale is open. */
  readonly offer = signal<Offer | null>(null);
  readonly price = price;
  constructor() {
    void this.loadHistory();
    inject(OrdersService).offer().then((o) => this.offer.set(o.available ? o : null), (e) => console.warn("The offer could not be loaded", e));
    // Who comes back from the frame finds the same chart open.
    const open = inject(ActivatedRoute).snapshot.queryParamMap.get("ceu");
    if (open) void this.open(open);
    const size = new ResizeObserver(() => this.measure());
    effect(() => {
      size.disconnect();
      const papers = this.papers()?.nativeElement;
      if (papers) size.observe(papers);
      this.measure();
    });
    inject(DestroyRef).onDestroy(() => size.disconnect());
  }
  private measure() {
    const papers = this.papers()?.nativeElement;
    this.side.set(papers && matchMedia(BESIDE).matches ? document.documentElement.clientWidth - papers.getBoundingClientRect().left : 0);
  }
  private show(chart: Chart) {
    this.lit.set("");
    this.threads.set(false);
    this.chart.set(chart);
    // The list of charts is further down the page than the watch.
    afterNextRender(() => scrollTo({ top: 0 }), { injector: this.injector });
  }
  private async action(fn: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set("");
    try {
      await fn();
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
  async loadHistory() {
    const ticket = ++this.historyTicket;
    const offset = this.offset();
    try {
      const items = await this.api.request<ChartItem[]>(
        `/astrology/charts?limit=${PAGE_SIZE}&offset=` + offset,
      );
      if (ticket === this.historyTicket) this.history.set(items);
    } catch (e) {
      if (ticket === this.historyTicket) this.error.set(errorText(e));
    }
  }
  page(delta: number) {
    this.offset.update((n) => Math.max(0, n + delta));
    void this.action(() => this.loadHistory());
  }
  /** `fold` tells which of the two equal hours it was, when the clock went back that day. */
  async calculate(fold: 0 | 1 | null = null) {
    const place = this.place();
    if (!place) return;
    await this.action(async () => {
      this.trouble.set(null);
      try {
        const chart = await this.api.request<Chart>("/astrology/charts", "POST", {
          birth_date: this.date,
          birth_time: this.unknown ? null : this.time,
          latitude: place.latitude,
          longitude: place.longitude,
          timezone: place.timezone,
          fold: this.unknown ? null : fold,
        });
        this.show(chart);
      } catch (e) {
        const trouble = clockTrouble(e);
        if (!trouble) throw e;
        return this.trouble.set(trouble);
      }
      await this.loadHistory();
    });
  }
  async open(id: string) {
    await this.action(async () =>
      this.show(await this.api.request<Chart>("/astrology/charts/" + id)),
    );
  }
  back() {
    this.chart.set(null);
    this.error.set("");
    this.question = "";
    this.key = "";
  }
  async interpret() {
    await this.action(async () => {
      this.key ||= crypto.randomUUID();
      const reading = await this.api.request<Reading>(
        "/readings",
        "POST",
        {
          kind: "astrology",
          chart_id: this.chart()!.id,
          question: this.question.trim(),
        },
        this.key,
      );
      await this.router.navigate(["/app/mesa", reading.id]);
    });
  }
  async remove() {
    await this.action(async () => {
      await this.api.request("/astrology/charts/" + this.chart()!.id, "DELETE");
      this.goodbye().nativeElement.close();
      this.back();
      await this.loadHistory();
    });
  }
  readonly planetName = planetName;
  readonly ofPlanet = ofPlanet;
  readonly signName = signName;
}
