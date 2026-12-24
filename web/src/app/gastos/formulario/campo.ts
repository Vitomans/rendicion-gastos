import { Component, input } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';

/** La etiqueta y el error que rodean a cada campo. El campo va adentro y lleva el id que se indica en "para". */
@Component({
  selector: 'app-campo',
  template: `
    <label [for]="para()">
      {{ etiqueta() }}
      @if (opcional()) {
        <span>(opcional)</span>
      }
    </label>
    <ng-content />
    <p class="falla" [id]="para() + '-error'">
      @if (campo()().touched()) {
        {{ campo()().errors()[0]?.message }}
      }
    </p>
  `,
  styles: `
    :host {
      display: block;
    }

    span {
      color: var(--suave);
      font-weight: 400;
    }

    p {
      margin: 0.25rem 0 0;
      font-size: 0.9rem;
    }
  `,
})
export class Campo {
  /** El id del campo. No se llama "id" para que no quede repetido en <app-campo>. */
  readonly para = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly campo = input.required<FieldTree<string>>();
  readonly opcional = input(false);
}
