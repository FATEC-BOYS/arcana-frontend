import { Component, input } from "@angular/core";
import type { Care } from "./guard";

@Component({
  selector: "arcana-care-note",
  standalone: true,
  template: `
    @for (line of care().lines; track $index) { <p>{{ line }}</p> }
    @for (contact of care().contacts; track contact.href) { <a class="button" [href]="contact.href">{{ contact.label }}</a> }
  `,
  styles: `.button { margin: 0 10px 10px 0; }`,
})
export class CareNoteComponent {
  readonly care = input.required<Care>();
}
