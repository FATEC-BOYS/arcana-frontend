import { computed, Injectable, signal } from "@angular/core";

export type Mood = "smile" | "surprised" | "thoughtful" | "serious";
export interface Host {
  id: string;
  name: string;
  poses: Record<Mood, string>;
  /** Closed eyes, drawn over the smile at the same coordinates (percentages of the pose). */
  blink: string;
  portrait: string;
  /** Full body shown on the title screen. */
  standing: string;
}
const art = (id: string, file: string) => `images/ritual/${id}/${file}.webp`;

export const HOSTS: Host[] = [
  {
    id: "host",
    name: "O Anfitrião",
    poses: {
      smile: art("host", "smile"),
      surprised: art("host", "surprised"),
      thoughtful: art("host", "thoughtful"),
      serious: art("host", "serious"),
    },
    blink: art("host", "blink"),
    portrait: art("host", "portrait"),
    standing: art("host", "standing"),
  },
  {
    id: "hostess",
    name: "A Anfitriã",
    poses: {
      smile: art("hostess", "smile"),
      surprised: art("hostess", "surprised"),
      thoughtful: art("hostess", "thoughtful"),
      serious: art("hostess", "serious"),
    },
    blink: art("hostess", "blink"),
    portrait: art("hostess", "portrait"),
    standing: art("hostess", "standing"),
  },
];
const KEY = "arcana.host";

/** Who receives the visitor, remembered on this device. */
@Injectable({ providedIn: "root" })
export class HostService {
  private readonly id = signal(localStorage.getItem(KEY) ?? HOSTS[0].id);
  readonly host = computed(() => HOSTS.find((h) => h.id === this.id()) ?? HOSTS[0]);
  readonly other = computed(() => HOSTS.find((h) => h !== this.host()) ?? HOSTS[0]);
  choose(host: Host) {
    this.id.set(host.id);
    localStorage.setItem(KEY, host.id);
  }
}
