import { Component, computed, ElementRef, inject, signal, viewChild } from "@angular/core";
import { Router, RouterLink, RouterLinkActive } from "@angular/router";
import { ArcanaService } from "../../core/api/arcana.service";
import { SignOutService } from "../../core/auth/sign-out.service";

interface Place { name: string; path: string; icon: string; query?: Record<string, string> }
const SHARED: Place[] = [
  { name: "As cartas", path: "/biblioteca", icon: "M-4-9H9V7H-4ZM-4-5l-5 2 4 13 5-2M2.5-4 5-1 2.5 2 0-1Z" },
  { name: "Quadro do céu", path: "/ceu", icon: "M-8-10H8V10H-8ZM0-6 1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5Z" },
];
/** Where who arrives is received. Who has a diary sits down in "Nova leitura". */
const SALON: Place = { name: "O salão", path: "/ritual", icon: "M0-10v5M-7-7v4M7-7v4M-7-3q0 6 7 6t7-6M0-5V8M-5 9H5" };
const HOME: Place = { name: "Início", path: "/", icon: "M0-10 10-1H7V9H2V3H-2V9H-7V-1H-10Z" };
/** Most degrees between one place and the next, and the arc of the dial they share when there are many. */
const STEP = 14.5, ARC = 88;
const TICKS = 61;
/** Pages that already ask who the person is: they are not a place to return to. */
const DOORS = /^\/(entrar|cadastro|recuperar-senha|redefinir-senha)/;
/** After signing in, the person comes back to the page where they were. */
export const wayBack = (url: string) => (DOORS.test(url) ? undefined : { returnUrl: url });

/** The places of the Arcana on the edge of a dial, with a needle that follows the person. */
@Component({
  selector: "arcana-place-menu",
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: "./place-menu.component.html",
  styleUrl: "./place-menu.component.css",
})
export class PlaceMenuComponent {
  private readonly api = inject(ArcanaService);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  readonly signedIn = this.api.signedIn;
  readonly exit = inject(SignOutService);
  readonly places = signal<Place[]>([]);
  /** The place the needle points at. */
  readonly pointed = signal(0);
  readonly needle = computed(() => this.angle(this.pointed()));
  readonly ticks = Array.from({ length: TICKS }, (_, i) => -60 + (i * 120) / (TICKS - 1));

  angle(i: number) {
    const gaps = this.places().length - (this.signedIn() ? 0 : 1);
    return (i - gaps / 2) * Math.min(STEP, ARC / gaps);
  }

  open() {
    this.places.set(this.api.signedIn() ? this.own() : this.visitor());
    const here = this.router.url.split(/[?#]/)[0];
    this.pointed.set(Math.max(0, this.places().findIndex((p) => p.path === here)));
    this.dialog().nativeElement.showModal();
  }
  close() {
    this.dialog().nativeElement.close();
  }
  /** The menu closes first, so the page under it can answer. */
  leave() {
    this.close();
    void this.exit.leave();
  }
  private own(): Place[] {
    return [
      HOME,
      { name: "Meu diário", path: "/app/diario", icon: "M0-6Q-5-9-10-7V7Q-5 5 0 8 5 5 10 7V-7Q5-9 0-6ZM0-6V8" },
      { name: "Nova leitura", path: "/app/leitura", icon: "M-9 9-6 1 5-10 9-6-2 5ZM-6 1l4 4M2-7l4 4" },
      ...SHARED,
      { name: "Mapa natal", path: "/app/mapa", icon: "M0-10A10 10 0 1 0 .01-10ZM-10 0Q0-6 10 0 0 6-10 0ZM0-10Q-6 0 0 10 6 0 0-10Z" },
      { name: "Minha conta", path: "/app/conta", icon: "M0-10A4.5 4.5 0 1 0 .01-10ZM-9 9Q-8 1 0 1T9 9Z" },
    ];
  }
  private visitor(): Place[] {
    const query = wayBack(this.router.url);
    return [
      HOME,
      SALON,
      ...SHARED,
      { name: "Entrar", path: "/entrar", icon: "M-4-9H8V9H-4M-10 0H3M-1-4 3 0-1 4", query },
      { name: "Criar conta", path: "/cadastro", icon: "M0-10 2.5-2.5 10 0 2.5 2.5 0 10-2.5 2.5-10 0-2.5-2.5Z", query },
    ];
  }
}
