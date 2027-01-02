import { afterNextRender, Component, inject, Injector, signal } from "@angular/core";
import { DatePipe, KeyValuePipe, DecimalPipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { ArcanaService, errorText } from "../../core/api/arcana.service";
import { Chart, ChartItem, Reading } from "../../core/api/models";
import { SkyWatchComponent } from "../../shared/sky/sky-watch.component";
import { planetName, signName } from "../../shared/sky/zodiac";
import { QUESTION_MAX, TextCountComponent } from "../../shared/ui/text-count.component";
function localDateISO(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

@Component({
  standalone: true,
  imports: [SkyWatchComponent, TextCountComponent, FormsModule, RouterLink, DatePipe, KeyValuePipe, DecimalPipe],
  template: `
    @if (chart(); as open) {
      <div class="sky"><arcana-sky-watch [data]="open.data" [lit]="lit()" (pick)="lit.set(lit() === $event ? '' : $event)" /></div>
    }
    <section class="page narrow" [class.open]="chart()">
    <h1>Seu mapa.<br /><em>Outros olhares.</em></h1>
    <div class="ritual-tabs">
      <a routerLink="/app/leitura">Tarot</a
      ><span class="active">Mapa natal</span>
    </div>
    @if (!chart()) {
      <p class="lead">
        Informe os dados do nascimento para calcular suas posições natais.
      </p>
      <a class="button" routerLink="/ritual" [queryParams]="{ cena: 'observatorio' }">Subir ao observatório</a>
      <p class="muted small">
        Lá em cima a gente conversa e você só diz a cidade. Se preferir, preencha abaixo.
      </p>
      <form #form="ngForm" (ngSubmit)="calculate()">
        <fieldset [disabled]="busy()">
          <label for="birth-date">Data de nascimento</label
          ><input
            id="birth-date"
            name="date"
            type="date"
            [(ngModel)]="date"
            min="1900-01-01"
            [max]="today"
            required
          />
          <label class="check"
            ><input type="checkbox" name="unknown" [(ngModel)]="unknown" /> Não
            sei meu horário de nascimento</label
          >
          @if (!unknown) {
            <label for="birth-time">Horário local</label
            ><input
              id="birth-time"
              name="time"
              type="time"
              [(ngModel)]="time"
              required
            />
          }
          <div class="field-row">
            <div>
              <label for="latitude">Latitude</label
              ><input
                id="latitude"
                name="latitude"
                type="number"
                [(ngModel)]="latitude"
                min="-66"
                max="66"
                step="any"
                required
                placeholder="Ex.: -23.55"
              />
            </div>
            <div>
              <label for="longitude">Longitude</label
              ><input
                id="longitude"
                name="longitude"
                type="number"
                [(ngModel)]="longitude"
                min="-180"
                max="180"
                step="any"
                required
                placeholder="Ex.: -46.63"
              />
            </div>
          </div>
          <label for="timezone">Fuso do local de nascimento</label
          ><input
            id="timezone"
            name="timezone"
            [(ngModel)]="timezone"
            required
            placeholder="Ex.: America/Sao_Paulo"
          />
          <p class="muted small">
            Use coordenadas e fuso da cidade onde você nasceu. O Arcana não
            busca a localização automaticamente.
          </p>
          <details>
            <summary>
              Meu horário ocorreu duas vezes na mudança de horário de verão
            </summary>
            <label for="fold">Qual ocorrência?</label
            ><select id="fold" name="fold" [(ngModel)]="fold">
              <option [ngValue]="null">Não se aplica</option>
              <option [ngValue]="0">Primeira ocorrência</option>
              <option [ngValue]="1">Segunda ocorrência</option>
            </select>
          </details>
          @if (unknown) {
            <p class="notice">
              Usaremos posições aproximadas ao meio-dia local. Casas, ascendente
              e desenho do mapa não serão apresentados.
            </p>
          }
          <button
            class="button"
            [disabled]="form.invalid || !date || date > today"
          >
            {{ busy() ? "Calculando seu céu…" : "Calcular meu mapa" }}
          </button>
        </fieldset>
      </form>
      @if (history().length) {
        <h2>Seus mapas</h2>
        <div class="history-list">
          @for (item of history(); track item.id) {
            <button (click)="open(item.id)" [disabled]="busy()">
              <span>{{ item.created_at * 1000 | date: "dd/MM/yyyy" }}</span
              ><strong
                >{{ item.birth_input.birth_date }} ·
                {{
                  item.birth_input.birth_time || "Horário desconhecido"
                }}</strong
              ><small>Abrir</small>
            </button>
          }
        </div>
        <div class="pagination">
          <button
            class="text-link"
            (click)="page(-20)"
            [disabled]="offset() === 0 || busy()"
          >
            Mais recentes</button
          ><button
            class="text-link"
            (click)="page(20)"
            [disabled]="history().length < 20 || busy()"
          >
            Mais antigos
          </button>
        </div>
      }
    } @else {
      <p class="lead">
        {{
          chart()!.data.birth_time_known
            ? "As posições do seu nascimento."
            : "Um retrato aproximado do céu."
        }}
      </p>
      <div class="planet-grid">
        @for (planet of chart()!.data.planets | keyvalue; track planet.key) {
          <div>
            <span>{{ planetName(planet.key) }}</span
            ><strong>{{ signName(planet.value.sign) }}</strong
            ><small>{{ planet.value.position | number: "1.1-1" }}°</small>
          </div>
        }
      </div>
      @for (limit of chart()!.data.limitations; track $index) {
        <p class="small muted">{{ limit }}</p>
      }
      <form #readingForm="ngForm" (ngSubmit)="interpret()">
        <label for="chart-question">O que você gostaria de explorar?</label
        ><textarea
          id="chart-question"
          name="question"
          [(ngModel)]="question"
          (ngModelChange)="key = ''"
          required
          minlength="5"
          [maxlength]="questionMax"
          rows="3"
          [disabled]="busy()"
        ></textarea>
        <arcana-text-count [used]="question.length" />
        <button
          class="button"
          [disabled]="
            busy() || readingForm.invalid || question.trim().length < 5
          "
        >
          Interpretar meu mapa
        </button>
      </form>
      <button class="text-link" (click)="back()" [disabled]="busy()">
        Voltar aos meus mapas
      </button>
      <details>
        <summary>Excluir este mapa</summary>
        <p>
          Mapas com leituras vinculadas só podem ser removidos após excluir
          essas leituras.
        </p>
        <button class="button secondary" (click)="remove()" [disabled]="busy()">
          Confirmar exclusão do mapa
        </button>
      </details>
    }
    @if (error()) {
      <p class="feedback error" role="alert">{{ error() }}</p>
    }
  </section>`,
  styles: `
    .page.narrow { background: linear-gradient(#e9bd7212, #0000 30%), #120c0aea; border-color: #d9b778; border-radius: 2px; outline: 1px solid #d9b7784d; outline-offset: -10px; box-shadow: 0 18px 44px #000a; }
    .sky { position: relative; height: clamp(520px, 100vh - 150px, 820px); margin-top: -1px; mask-image: linear-gradient(#000 92%, #0000); }
    @media (min-width: 1100px) { .page.narrow:not(.open) { max-width: 620px; margin-left: max(30px, calc(50% - 600px)); } }
    :host::before { content: ""; position: fixed; z-index: -1; inset: 0; background: linear-gradient(#0a061466, #0a061426 40%, #0a061499), url("/images/ritual/observatory.webp") 62% 50% / cover; }
  `,
})
export class AstrologyPage {
  readonly questionMax = QUESTION_MAX;
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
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
  latitude: number | null = null;
  longitude: number | null = null;
  timezone = "America/Sao_Paulo";
  fold: number | null = null;
  question = "";
  key = "";
  today = localDateISO();
  private historyTicket = 0;
  constructor() {
    void this.loadHistory();
  }
  private show(chart: Chart) {
    this.lit.set("");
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
        "/astrology/charts?limit=20&offset=" + offset,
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
  async calculate() {
    await this.action(async () => {
      const chart = await this.api.request<Chart>("/astrology/charts", "POST", {
        birth_date: this.date,
        birth_time: this.unknown ? null : this.time,
        latitude: this.latitude,
        longitude: this.longitude,
        timezone: this.timezone,
        fold: this.unknown ? null : this.fold,
      });
      this.show(chart);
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
      this.back();
      await this.loadHistory();
    });
  }
  readonly planetName = planetName;
  readonly signName = signName;
}
