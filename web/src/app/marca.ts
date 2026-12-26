import { Component } from '@angular/core';

/** El logo: una boleta con un signo igual, porque las cuentas cuadran. */
@Component({
  selector: 'app-marca',
  template: `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        class="papel"
        d="M3 5a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v25l-4.3-3.4L20.3 30 16 26.6 11.7 30 7.3 26.6 3 30z"
      />
      <path class="igual" d="M10 11h12M10 18.5h12" />
    </svg>
    Cuadra
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 1.45rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1;
    }

    svg {
      width: 1.6rem;
    }

    .papel {
      fill: var(--destacador);
    }

    .igual {
      stroke: var(--tinta);
      stroke-width: 4;
      stroke-linecap: round;
    }
  `,
})
export class Marca {}
