import { Component, computed, input } from '@angular/core';

/** Íconos propios, dibujados con líneas en un cuadro de 24 × 24. */
const TRAZOS = {
  transporte: 'M5 16v-4l2-5.5h10L19 12v4zM5 12h14M7 16v2.5M17 16v2.5M8 14h.01M16 14h.01',
  combustible: 'M5 20V5h8v15M3.5 20h11M5 10.5h8M13 12h2.5v4.5a1.75 1.75 0 0 0 3.5 0V9l-3-3',
  alimentacion: 'M7 4v16M4.5 4v4a2.5 2.5 0 0 0 5 0V4M17 20V4c-2.5 1.5-3.5 4-3.5 8.5H17',
  alojamiento: 'M3.5 19V6M3.5 16h17v3M20.5 16v-3a3 3 0 0 0-3-3H11v6M7.25 12.5h.01',
  materiales: 'M5 5h12v5H5zM17 7.5h2.5V13H12v2.5M10.5 15.5h3V20h-3z',
  otros: 'M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9.5 8.5h5M9.5 12.5h5',
  gastos: 'M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9.5 8.5h5M9.5 12.5h5',
  reportes: 'M4 20h16M6.5 16.5V12M12 16.5v-11M17.5 16.5V9',
  avisos: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4',
} as const;

@Component({
  selector: 'app-icono',
  template: ` <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="trazo()" /></svg> `,
  styles: `
    :host {
      display: inline-grid;
      flex: none;
    }

    svg {
      width: 1.5rem;
      height: 1.5rem;
      fill: none;
      stroke: currentcolor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class Icono {
  readonly nombre = input.required<keyof typeof TRAZOS>();
  protected readonly trazo = computed(() => TRAZOS[this.nombre()]);
}
