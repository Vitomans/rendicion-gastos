import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../mensaje-de-error';
import { SesionService } from '../../sesion/sesion.service';
import { DiaPipe, nombreDelMes, PesosPipe, ultimosMeses } from '../formatos';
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
  readonly mes = input<string>();

  protected readonly categorias = Object.entries(CATEGORIAS);
  protected readonly nombreEstado = ESTADOS;
  protected readonly nombreCategoria = CATEGORIAS;

  protected readonly esJefe = computed(() => this.usuario()?.rol === 'jefe');
  /** El jefe no ve borradores, así que ese filtro no le sirve. */
  protected readonly estados = computed(() =>
    Object.entries(ESTADOS).filter(([estado]) => !this.esJefe() || estado !== 'borrador'),
  );
  protected readonly meses = ultimosMeses(6).map((mes) => [mes, nombreDelMes(mes)]);

  private readonly filtros = computed(() => {
    const filtros: Record<string, string> = {};
    const [estado, categoria, mes] = [this.estado(), this.categoria(), this.mes()];
    if (estado) filtros['estado'] = estado;
    if (categoria) filtros['categoria'] = categoria;
    if (mes) filtros['mes'] = mes;
    return filtros;
  });
  protected readonly hayFiltros = computed(() => Object.keys(this.filtros()).length > 0);
  /** Descarga lo mismo que se ve en la lista */
  protected readonly descarga = computed(
    () => `/api/planillas/gastos?${new URLSearchParams(this.filtros())}`,
  );

  /** Se pide de nuevo sola cuando cambian los filtros o el rol. */
  protected readonly gastos = httpResource<Gasto[]>(() => {
    if (!this.usuario()) return undefined;
    return { url: '/api/gastos', params: this.filtros() };
  });

  protected readonly error = computed(() => {
    const error = this.gastos.error();
    return error ? mensajeDeError(error) : '';
  });

  protected readonly suma = computed(() =>
    this.gastos.hasValue() ? this.gastos.value().reduce((suma, gasto) => suma + gasto.total, 0) : 0,
  );

  protected filtrar(filtro: 'estado' | 'categoria' | 'mes', evento: Event) {
    const valor = (evento.target as HTMLSelectElement).value;
    void this.router.navigate([], {
      queryParams: { [filtro]: valor || null },
      queryParamsHandling: 'merge',
    });
  }
}
