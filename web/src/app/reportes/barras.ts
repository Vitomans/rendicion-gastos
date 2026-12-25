import { Component, computed, input } from '@angular/core';

export interface Barra {
  nombre: string;
  valor: number;
  /** El valor como se lee: "$12.500" */
  texto: string;
  detalle?: string;
}

/** Barras para comparar. Es una tabla: el valor siempre está escrito, y se puede leer sin ver las barras. */
@Component({
  selector: 'app-barras',
  template: `
    <table>
      <caption>
        {{
          titulo()
        }}
      </caption>
      <tbody>
        @for (barra of conAncho(); track barra.nombre) {
          <tr>
            <th scope="row">
              {{ barra.nombre }}
              @if (barra.detalle) {
                <span>{{ barra.detalle }}</span>
              }
            </th>
            <td class="valor">{{ barra.texto }}</td>
            <td class="barra" aria-hidden="true"><div [style.width.%]="barra.ancho"></div></td>
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    table,
    tbody {
      display: block;
    }

    caption {
      display: block;
      margin-bottom: 0.5rem;
      font-size: 1.05rem;
      font-weight: 700;
      text-align: left;
    }

    tr {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 0.25rem 1rem;
      padding-block: 0.45rem;
    }

    th,
    td {
      padding: 0;
    }

    th {
      overflow-wrap: anywhere;
      font-weight: 400;
      text-align: left;
    }

    span {
      color: var(--suave);
      font-size: 0.9rem;
    }

    .valor {
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }

    .barra {
      grid-column: 1 / -1;
    }

    .barra div {
      min-width: 2px;
      height: 0.6rem;
      border-radius: 0 4px 4px 0;
      background: var(--marca);
    }
  `,
})
export class Barras {
  readonly titulo = input.required<string>();
  readonly barras = input.required<Barra[]>();

  protected readonly conAncho = computed(() => {
    const mayor = Math.max(...this.barras().map((b) => b.valor), 1);
    return this.barras().map((barra) => ({ ...barra, ancho: (barra.valor / mayor) * 100 }));
  });
}
