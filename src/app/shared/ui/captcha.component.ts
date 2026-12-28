import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  signal,
} from "@angular/core";

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}
let loadPromise: Promise<void> | undefined;
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!loadPromise) {
    loadPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      const timer = setTimeout(() => {
        script.remove();
        reject(new Error("Turnstile timeout"));
      }, 10000);
      script.onload = () => {
        clearTimeout(timer);
        resolve();
      };
      script.onerror = () => {
        clearTimeout(timer);
        script.remove();
        reject(new Error("Turnstile unavailable"));
      };
      document.head.appendChild(script);
    }).catch((error) => {
      loadPromise = undefined;
      throw error;
    });
  }
  return loadPromise;
}

@Component({
  selector: "arcana-captcha",
  standalone: true,
  template: `
    <div #widget></div>
    @if (failed()) {
      <p role="alert" class="muted">A verificação de segurança falhou.</p>
      <button type="button" class="button secondary" (click)="retry()">
        Tentar de novo
      </button>
    }
  `,
})
export class CaptchaComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) siteKey = "";
  @Input({ required: true }) action = "";
  @Output() tokenChange = new EventEmitter<string>();
  @ViewChild("widget") private widget!: ElementRef<HTMLElement>;
  readonly failed = signal(false);
  private id: string | undefined;
  private destroyed = false;
  private rendering = false;
  ngAfterViewInit() {
    void this.render();
  }
  private async render() {
    if (this.rendering || this.destroyed) return;
    this.rendering = true;
    this.failed.set(false);
    try {
      await loadTurnstile();
      if (this.destroyed) return;
      if (!window.turnstile) throw new Error("Turnstile unavailable");
      this.id = window.turnstile.render(this.widget.nativeElement, {
        sitekey: this.siteKey,
        action: this.action,
        size: "flexible",
        theme: "auto",
        callback: (token: string) => {
          this.failed.set(false);
          this.tokenChange.emit(token);
        },
        "expired-callback": () => this.tokenChange.emit(""),
        "error-callback": () => {
          this.tokenChange.emit("");
          this.failed.set(true);
        },
      });
    } catch {
      if (!this.destroyed) this.failed.set(true);
    } finally {
      this.rendering = false;
    }
  }
  reset() {
    this.tokenChange.emit("");
    if (this.id && window.turnstile) window.turnstile.reset(this.id);
  }
  retry() {
    this.failed.set(false);
    if (this.id) this.reset();
    else void this.render();
  }
  ngOnDestroy() {
    this.destroyed = true;
    if (this.id && window.turnstile) window.turnstile.remove(this.id);
  }
}
