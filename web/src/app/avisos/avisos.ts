import { Component, computed, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MomentoPipe, PesosPipe } from '../gastos/formatos';
import { ESTADOS } from '../gastos/gasto';
import { mensajeDeError } from '../mensaje-de-error';
import { AvisosService } from './avisos.service';

@Component({
  selector: 'app-avisos',
  imports: [MomentoPipe, PesosPipe, RouterLink],
  styleUrl: './avisos.css',
  templateUrl: './avisos.html',
})
export class Avisos {
  private readonly servicio = inject(AvisosService);

  protected readonly avisos = this.servicio.avisos;
  protected readonly estados = ESTADOS;
  protected readonly error = computed(() => {
    const error = this.avisos.error();
    return error ? mensajeDeError(error) : '';
  });

  constructor() {
    // El menú los pidió al entrar: aquí se piden de nuevo, porque los gastos pudieron cambiar
    this.avisos.reload();
    effect(() => {
      if (this.avisos.isLoading() || !this.avisos.hasValue()) return;
      untracked(() => void this.servicio.marcarLeidos());
    });
  }
}
