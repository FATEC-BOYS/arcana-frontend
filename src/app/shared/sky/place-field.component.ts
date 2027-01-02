import { Component, ElementRef, inject, input, model, signal, viewChild } from "@angular/core";
import { errorText } from "../../core/api/arcana.service";
import { Place, PlacesService } from "./places.service";

/** A field that turns the name of a city into its place on the map and its time zone. */
@Component({
  selector: "arcana-place-field",
  standalone: true,
  host: { "(focusout)": "left($event)" },
  template: `
    <input #field [id]="fieldId()" type="text" role="combobox" autocomplete="off" maxlength="80" placeholder="Comece a escrever e escolha na lista" aria-autocomplete="list"
      [attr.aria-expanded]="found().length > 0" [attr.aria-controls]="fieldId() + '-list'" [attr.aria-describedby]="fieldId() + '-note'"
      [attr.aria-activedescendant]="at() >= 0 ? fieldId() + '-' + at() : null"
      [value]="text()" (focus)="warm()" (input)="type($any($event.target).value)" (keydown)="key($event)" />
    <ul [id]="fieldId() + '-list'" role="listbox" aria-label="Cidades encontradas" [hidden]="!found().length">
      @for (city of found(); track city.label; let i = $index) {
        <li role="option" [id]="fieldId() + '-' + i" [attr.aria-selected]="i === at()" (pointerdown)="$event.preventDefault()" (click)="choose(city)">{{ city.label }}</li>
      }
    </ul>
    <small [id]="fieldId() + '-note'" role="status">
      @if (trouble()) { {{ trouble() }} }
      @else if (none()) { Não achei essa cidade. Tente a maior que houver por perto. }
      @else if (place(); as p) { Fuso {{ p.timezone }} }
      @else { Cidades: GeoNames, CC BY 4.0 }
    </small>
  `,
  styles: `
    :host { display: block; position: relative; }
    input { width: 100%; padding-inline: 4px; }
    ul { position: absolute; z-index: 2; top: 50px; left: 0; right: 0; margin: 0; padding: 6px 0; list-style: none; background: #fffaf0; outline: 1px solid #a87a35; box-shadow: 0 12px 22px #0008; }
    li { margin: 0; padding: 10px 16px; color: #3b1a16; font-size: 20px; font-weight: 600; line-height: 1.2; cursor: pointer; }
    li:is(:hover, [aria-selected="true"]) { background: #8c172c; color: #fff0cf; }
    small { display: block; margin-top: 5px; font-size: 16px; line-height: 1.25; color: #6d463a; }
  `,
})
export class PlaceFieldComponent {
  /** Identifier of the field itself, for its label. */
  readonly fieldId = input.required<string>();
  readonly place = model<Place | null>(null);
  readonly text = signal("");
  readonly found = signal<Place[]>([]);
  readonly at = signal(-1);
  readonly none = signal(false);
  readonly trouble = signal("");
  private readonly places = inject(PlacesService);
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");

  /** Brings the list before the first letter; a failure is told by the search. */
  warm() {
    this.places.load().catch(() => {});
  }
  async type(text: string) {
    this.text.set(text);
    this.place.set(null);
    this.trouble.set("");
    const current = () => this.text() === text && !this.place();
    try {
      const found = await this.places.search(text);
      if (!current()) return;
      this.at.set(-1);
      this.found.set(found);
      this.none.set(text.trim().length > 2 && !found.length);
    } catch (e) {
      if (current()) this.trouble.set(errorText(e));
    }
  }
  choose(place: Place) {
    this.place.set(place);
    this.text.set(place.label);
    this.found.set([]);
    this.at.set(-1);
    this.none.set(false);
    this.field().nativeElement.focus();
  }
  key(e: KeyboardEvent) {
    const found = this.found();
    if (!found.length) return;
    if (e.key === "ArrowDown") this.at.update((i) => (i + 1) % found.length);
    else if (e.key === "ArrowUp") this.at.update((i) => (i <= 0 ? found.length : i) - 1);
    else if (e.key === "Enter") this.choose(found[Math.max(0, this.at())]);
    else if (e.key === "Escape") this.found.set([]);
    else return;
    e.preventDefault();
  }
  left(e: FocusEvent) {
    if (!this.root.contains(e.relatedTarget as Node | null)) this.found.set([]);
  }
}
