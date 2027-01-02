import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { firstValueFrom } from "rxjs";

export interface Place {
  label: string;
  latitude: number;
  longitude: number;
  timezone: string;
}
/** Rows are sorted by population; the last item lists other names of big cities abroad. */
type Row = [name: string, country: string, region: string, lat: number, lon: number, zone: number, others?: string[]];
/** Country whose cities need no country name and come first while the name is still incomplete. */
const HOME = "BR";
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Finds birthplaces in a list served with the app, so what is typed never leaves the device. */
@Injectable({ providedIn: "root" })
export class PlacesService {
  private readonly http = inject(HttpClient);
  private readonly countries = new Intl.DisplayNames("pt-BR", { type: "region" });
  private list?: Promise<{ zones: string[]; places: Row[] }>;

  load() {
    this.list ??= firstValueFrom(this.http.get<{ zones: string[]; places: Row[] }>("data/places.json")).catch((e) => {
      this.list = undefined;
      throw e;
    });
    return this.list;
  }
  /** The largest city of a time zone or, when none is listed under that name, of those whose clock shows the same hour. */
  async largest(zone: string): Promise<Place | null> {
    const { zones, places } = await this.load(), now = new Date();
    const clock = (timeZone: string) => now.toLocaleString("en-US", { timeZone });
    const same = new Set(zones.flatMap((name, i) => (clock(name) === clock(zone) ? [i] : [])));
    const row = places.find((p) => zones[p[5]] === zone) ?? places.find((p) => same.has(p[5]));
    return row ? { label: this.named(row), latitude: row[3], longitude: row[4], timezone: zones[row[5]] } : null;
  }
  /** The city of the list that stands on these coordinates, when there is only one. */
  async at({ latitude, longitude, timezone }: Omit<Place, "label">): Promise<Place | null> {
    const { zones, places } = await this.load();
    const [row, twin] = places.filter((p) => p[3] === latitude && p[4] === longitude && zones[p[5]] === timezone);
    return row && !twin ? { label: this.named(row), latitude, longitude, timezone } : null;
  }
  private named([city, country, region]: Row, name: string = city) {
    return [name, region, country === HOME ? "" : this.countries.of(country)].filter(Boolean).join(", ");
  }
  async search(text: string, limit = 5): Promise<Place[]> {
    const { zones, places } = await this.load();
    const [name, ...rest] = text.split(",").map(plain);
    if (name.length < 2) return [];
    const exact = new Map<string, Place>(), near = new Map<string, Place>(), far = new Map<string, Place>();
    for (const row of places) {
      const [city, country, , latitude, longitude, zone, others = []] = row;
      const known = [city, ...others].filter((n) => plain(n).startsWith(name));
      if (!known.length) continue;
      const best = known.find((n) => plain(n) === name) ?? known[0];
      const label = this.named(row, best);
      if (!rest.every((part) => plain(label).includes(part))) continue;
      const group = plain(best) === name ? exact : country === HOME ? near : far;
      if (!group.has(label)) group.set(label, { label, latitude, longitude, timezone: zones[zone] });
      if (exact.size >= limit) break;
    }
    return [...exact.values(), ...near.values(), ...far.values()].slice(0, limit);
  }
}
