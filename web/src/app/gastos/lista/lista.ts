import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icono } from '../../icono';
import { mensajeDeError } from '../../mensaje-de-error';
import { SesionService } from '../../sesion/sesion.service';
import { DiaCortoPipe, nombreDelMes, PesosPipe, ultimosMeses } from '../formatos';
import { CATEGORIAS, ESTADOS, Gasto } from '../gasto';

const sumar = (gastos: Gasto[]) => gastos.reduce((suma, gasto) => suma + gasto.total, 0);

@Component({
  selector: 'app-lista',
  imports: [Icono, RouterLink, DiaCortoPipe, PesosPipe],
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

  private readonly lista = computed(() => (this.gastos.hasValue() ? this.gastos.value() : []));
  protected readonly suma = computed(() => sumar(this.lista()));

  /** La API los manda del más nuevo al más antiguo: basta cortar cuando cambia el mes. */
  protected readonly porMes = computed(() => {
    const grupos: { mes: string; nombre: string; gastos: Gasto[]; suma: number }[] = [];
    for (const gasto of this.lista()) {
      const mes = gasto.fecha.slice(0, 7);
      if (grupos.at(-1)?.mes !== mes) {
        grupos.push({ mes, nombre: nombreDelMes(mes), gastos: [], suma: 0 });
      }
      const grupo = grupos[grupos.length - 1];
      grupo.gastos.push(gasto);
      grupo.suma += gasto.total;
    }
    return grupos;
  });

  /** Lo que espera a quien mira: al jefe, revisar; al trabajador, corregir o enviar. */
  protected readonly pendientes = computed(() => {
    if (this.hayFiltros()) return [];
    const con = (estado: Gasto['estado'], uno: string, varios: string, accion: string) => {
      const gastos = this.lista().filter((gasto) => gasto.estado === estado);
      const texto = gastos.length === 1 ? `1 gasto ${uno}` : `${gastos.length} gastos ${varios}`;
      return { estado, cantidad: gastos.length, texto, suma: sumar(gastos), accion };
    };
    const todos = this.esJefe()
      ? [con('enviado', 'espera tu revisión', 'esperan tu revisión', 'Revisar')]
      : [
          con('rechazado', 'por corregir', 'por corregir', 'Corregir'),
          con('borrador', 'sin enviar', 'sin enviar', 'Completar'),
        ];
    return todos.filter((pendiente) => pendiente.cantidad > 0);
  });

  protected filtrar(filtro: 'estado' | 'categoria' | 'mes', evento: Event) {
    const valor = (evento.target as HTMLSelectElement).value;
    void this.router.navigate([], {
      queryParams: { [filtro]: valor || null },
      queryParamsHandling: 'merge',
    });
  }
}
