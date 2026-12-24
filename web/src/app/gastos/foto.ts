import { Component, input } from '@angular/core';

/** La foto del documento. Al tocarla se abre grande en otra pestaña. */
@Component({
  selector: 'app-foto',
  template: `
    <a [href]="src()" target="_blank" rel="noopener">
      <img [src]="src()" alt="Foto del documento. Ábrela para verla grande." />
    </a>
  `,
  styles: `
    a {
      display: block;
    }

    img {
      display: block;
      width: 100%;
      max-height: 26rem;
      border: 1px solid var(--borde);
      border-radius: var(--radio);
      background: #dfe5e0;
      object-fit: contain;
    }
  `,
})
export class Foto {
  readonly src = input.required<string>();
}
