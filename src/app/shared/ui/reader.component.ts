import { Component, ElementRef, input, output, signal, viewChild } from "@angular/core";

/** A sheet to read on top of the page. When it is locked, the answer only opens at the end of the text. */
@Component({
  selector: "arcana-reader",
  standalone: true,
  template: `
    <dialog #dialog aria-labelledby="reader-title" (cancel)="closable() ? closed.emit() : $event.preventDefault()" (keydown.escape)="closable() || $event.preventDefault()">
      <header>
        <h2 id="reader-title">{{ name() }}</h2>
        @if (locked()) {
          <p class="tip" [class.done]="read()">{{ read() ? "Você chegou ao fim. Agora é com você." : "Role o texto até o fim para liberar o botão." }}</p>
          <i class="thread" aria-hidden="true"><b [style.scale]="far() + ' 1'"></b></i>
        }
      </header>
      <div #sheet class="sheet" tabindex="0" role="region" [attr.aria-label]="name()" (scroll)="look()"><div #text><ng-content /></div></div>
      <footer>
        @if (error()) { <p class="said" role="alert">{{ error() }}</p> }
        <button type="button" class="text-link" [disabled]="busy()" (click)="closed.emit()">{{ away() }}</button>
        <button type="button" class="button" [disabled]="busy() || (locked() && !read())" (click)="answered.emit()">{{ busy() ? "Aguarde…" : action() }}</button>
      </footer>
      <span class="sr" aria-live="polite">{{ locked() && read() ? "Fim do texto. O botão está liberado." : "" }}</span>
    </dialog>
  `,
  styles: `
    dialog { box-sizing: border-box; width: min(760px, calc(100vw - 24px)); height: min(820px, calc(100dvh - 24px)); max-width: none; max-height: none; margin: auto; padding: 0; border: 0; overflow: hidden; background: url("/images/book/paper.webp") center / 460px; outline: 1px solid #a87a3599; outline-offset: -11px; box-shadow: 0 30px 60px #000c; color: #3b1a16; }
    dialog[open] { display: flex; flex-direction: column; }
    dialog::backdrop { background: #0a0307d0; }
    :host(.short) dialog { height: fit-content; }
    header { flex: none; padding: 30px 44px 0; }
    h2 { margin: 0; font: 700 30px/1.15 Cinzel, serif; color: #7c1226; text-shadow: none; }
    .tip { margin: 8px 0 12px; font-size: 19px; line-height: 1.3; font-weight: 700; color: #7c1226; }
    .tip.done { color: #3b1a16; }
    /* A thread that is sewn while the person reads. */
    .thread { display: block; height: 3px; background: repeating-linear-gradient(90deg, #a87a3588 0 8px, #0000 8px 13px); }
    .thread b { display: block; height: 100%; background: #7c1226; transform-origin: 0; }
    .sheet { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin: 0 20px; padding: 24px 24px 30px; scrollbar-color: #7c1226 #a87a3533; }
    .sheet:focus-visible { outline: 1px solid #a87a35; outline-offset: -2px; }
    footer { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 20px; max-width: none; margin: 0 24px 14px; padding: 6px 20px 8px; border-top: 1px solid #a87a35; }
    footer .text-link { color: #7c1226; }
    footer .button { margin: 6px 0; }
    .said { flex: 1 0 100%; margin: 8px 0 0; color: #7c1226; font-weight: 700; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    @media (max-width: 760px) {
      header { padding: 26px 26px 0; }
      h2 { font-size: 24px; }
      .tip { font-size: 18px; }
      .sheet { margin: 0 12px; padding: 18px 14px 24px; }
      footer { justify-content: center; margin: 0 14px 12px; }
      footer .button { order: -1; min-width: 0; }
    }
  `,
  host: { "[class.short]": "!locked()" },
})
export class ReaderComponent {
  readonly name = input.required<string>();
  readonly action = input.required<string>();
  readonly away = input("Fechar");
  readonly locked = input(false);
  /** Without it the Esc key does nothing: the page under it waits for an answer. */
  readonly closable = input(true);
  readonly busy = input(false);
  readonly error = input("");
  readonly answered = output<void>();
  readonly closed = output<void>();
  readonly read = signal(false);
  readonly far = signal(0);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  private readonly sheet = viewChild.required<ElementRef<HTMLElement>>("sheet");
  private readonly text = viewChild.required<ElementRef<HTMLElement>>("text");
  /** The text may still be growing, and a tall screen may show it whole. */
  private readonly grown = new ResizeObserver(() => this.look());

  open() {
    const dialog = this.dialog().nativeElement, sheet = this.sheet().nativeElement;
    if (dialog.open) return;
    dialog.showModal();
    sheet.scrollTop = 0;
    sheet.focus({ preventScroll: true });
    this.grown.observe(this.text().nativeElement);
    this.grown.observe(sheet);
  }
  close() {
    this.grown.disconnect();
    if (this.dialog().nativeElement.open) this.dialog().nativeElement.close();
  }
  look() {
    const { scrollTop, clientHeight, scrollHeight } = this.sheet().nativeElement;
    if (!clientHeight) return;
    const left = scrollHeight - clientHeight;
    this.far.set(left > 0 ? Math.min(1, scrollTop / left) : 1);
    if (left - scrollTop < 12) this.read.set(true);
  }
}
