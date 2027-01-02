import { Component, input } from "@angular/core";
import { RouterLink } from "@angular/router";
import { PlaceMenuComponent } from "../shared/ui/place-menu.component";
@Component({
  selector: "arcana-shell",
  standalone: true,
  imports: [RouterLink, PlaceMenuComponent],
  template: `<a class="skip-link" href="#main">Pular para o conteúdo</a>
    <header class="site-header">
      <a
        class="wordmark"
        [routerLink]="privateArea() ? '/app/diario' : '/'"
        aria-label="Arcana — início"
        >Arcana</a
      >
      <button
        class="sound-toggle"
        type="button"
        (click)="toggleSound()"
        [attr.aria-pressed]="soundOn"
        [attr.aria-label]="soundOn ? 'Desativar sons' : 'Ativar sons'"
      >
        {{ soundOn ? "Som ligado" : "Som desligado" }}
      </button>
      <arcana-place-menu />
    </header>
    <main id="main" tabindex="-1"><ng-content /></main>
    <footer>
      <span>Arcana. Entre cartas, novas perspectivas.</span
      ><span>Entretenimento e reflexão.</span>
    </footer>`,
})
export class ShellComponent {
  readonly privateArea = input(false);
  soundOn = false;
  toggleSound() {
    this.soundOn = !this.soundOn;
    if (!this.soundOn || typeof window === "undefined") return;
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 528;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 1.2);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 1.25);
    oscillator.onended = () => void context.close();
  }
}
