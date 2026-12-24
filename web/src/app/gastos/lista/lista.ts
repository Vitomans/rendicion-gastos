import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../mensaje-de-error';
import { SesionService } from '../../sesion/sesion.service';
import { DiaPipe, PesosPipe } from '../formatos';
import { CATEGORIAS, ESTADOS, Gasto } from '../gasto';

@Component({
  selector: 'app-lista',
  imports: [RouterLink, DiaPipe, PesosPipe],
  styleUrl: './lista.css',
  templateUrl: './lista.html',
})
export class Lista {
  private readonly router = inject(Router);
  private readonly usuario = inject(SesionService).usuario;

  // Los filtros viven en la dirección (/gastos?estado=enviado): se pueden compartir y funciona "atrás"
  readonly estado = input<string>();
  readonly categoria = input<string>();

  protected readonly categorias = Object.entries(CATEGORIAS);
  protected readonly nombreEstado = ESTADOS;
  protected readonly nombreCategoria = CATEGORIAS;

  protected readonly esJefe = computed(() => this.usuario()?.rol === 'jefe');
  /** El jefe no ve borradores, así que ese filtro no le sirve. */
  protected readonly estados = computed(() =>
    Object.entries(ESTADOS).filter(([estado]) => !this.esJefe() || estado !== 'borrador'),
  );
  protected readonly hayFiltros = computed(() => !!this.estado() || !!this.categoria());

  /** Se pide de nuevo sola cuando cambian los filtros o el rol. */
  protected readonly gastos = httpResource<Gasto[]>(() => {
    if (!this.usuario()) return undefined;
    const params: Record<string, string> = {};
    const [estado, categoria] = [this.estado(), this.categoria()];
    if (estado) params['estado'] = estado;
    if (categoria) params['categoria'] = categoria;
    return { url: '/api/gastos', params };
  });

  protected readonly error = computed(() => {
    const error = this.gastos.error();
    return error ? mensajeDeError(error) : '';
  });

  protected readonly suma = computed(() =>
    this.gastos.hasValue() ? this.gastos.value().reduce((suma, gasto) => suma + gasto.total, 0) : 0,
  );

  protected filtrar(filtro: 'estado' | 'categoria', evento: Event) {
    const valor = (evento.target as HTMLSelectElement).value;
    void this.router.navigate([], {
      queryParams: { [filtro]: valor || null },
      queryParamsHandling: 'merge',
    });
  }
}
