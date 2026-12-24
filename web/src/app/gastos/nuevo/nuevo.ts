import { Component, OnDestroy, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Escaneo, Escaner } from '../escaner/escaner';
import { Formulario } from '../formulario/formulario';
import { Lectura } from '../gasto';

/** Un gasto nuevo parte con el escáner. El formulario viene después, ya lleno, o vacío si es a mano. */
@Component({
  selector: 'app-nuevo',
  imports: [Escaner, Formulario, RouterLink],
  template: `
    @if (paso() === 'escanear') {
      <a class="volver" routerLink="/gastos">Volver</a>
      <h1>Nuevo gasto</h1>
      <app-escaner (leida)="revisar($event)" (aMano)="paso.set('escribir')" />
    } @else {
      <app-formulario [lectura]="lectura()" [foto]="foto()" (otraFoto)="escanear()" />
    }
  `,
})
export class Nuevo implements OnDestroy {
  protected readonly paso = signal<'escanear' | 'escribir'>('escanear');
  protected readonly lectura = signal<Lectura | null>(null);
  protected readonly foto = signal('');

  protected revisar({ lectura, foto }: Escaneo) {
    this.foto.set(URL.createObjectURL(foto));
    this.lectura.set(lectura);
    this.paso.set('escribir');
  }

  protected escanear() {
    this.soltarFoto();
    this.lectura.set(null);
    this.paso.set('escanear');
  }

  ngOnDestroy() {
    this.soltarFoto();
  }

  private soltarFoto() {
    URL.revokeObjectURL(this.foto());
    this.foto.set('');
  }
}
