import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { mensajeDeError } from '../mensaje-de-error';
import { SesionService } from '../sesion/sesion.service';
import { enPesos, hoyEnChile, nombreDelMes, PesosPipe } from '../gastos/formatos';
import { CATEGORIAS } from '../gastos/gasto';
import { Barra, Barras } from './barras';
import { Preguntas } from './preguntas/preguntas';
import { Reporte } from './reporte';

/** Lo que mide la columna más alta, en rem. Las demás van en proporción. */
const ALTO_MAXIMO = 7;

const cuantos = (cantidad: number) => (cantidad === 1 ? '1 gasto' : `${cantidad} gastos`);
const mesCorto = new Intl.DateTimeFormat('es-CL', { month: 'short', timeZone: 'UTC' });

@Component({
  selector: 'app-reportes',
  imports: [Barras, PesosPipe, Preguntas, RouterLink],
  styleUrl: './reportes.css',
  templateUrl: './reportes.html',
})
export class Reportes {
  private readonly usuario = inject(SesionService).usuario;

  /** El mes vive en la dirección: /reportes?mes=2026-11 */
  readonly mes = input<string>();
  protected readonly esJefe = computed(() => this.usuario()?.rol === 'jefe');

  protected readonly pedido = httpResource<Reporte>(() => {
    if (!this.usuario()) return undefined;
    const mes = this.mes();
    return { url: '/api/reportes', params: mes ? { mes } : undefined };
  });
  /** Mientras carga otro mes se sigue viendo el anterior, para que la pantalla no salte. */
  protected readonly reporte = linkedSignal<Reporte | undefined, Reporte | undefined>({
    source: () => (this.pedido.hasValue() ? this.pedido.value() : undefined),
    computation: (nuevo, anterior) => nuevo ?? anterior?.value,
  });
  protected readonly error = computed(() => {
    const error = this.pedido.error();
    return error ? mensajeDeError(error) : '';
  });

  protected readonly nombreDelMes = nombreDelMes;
  protected readonly actual = hoyEnChile().slice(0, 7);
  protected readonly columnas = computed(() => {
    const meses = this.reporte()?.porMes ?? [];
    const mayor = Math.max(...meses.map((m) => m.total), 1);
    return meses.map(({ nombre, total }) => ({
      mes: nombre,
      corto: mesCorto.format(new Date(`${nombre}-01`)).replace('.', ''),
      // "$153 mil": en una columna angosta no cabe el monto entero
      monto: total ? `$${Math.round(total / 1000)} mil` : '$0',
      lectura: `${nombreDelMes(nombre)}: ${enPesos(total)}`,
      alto: (total / mayor) * ALTO_MAXIMO,
    }));
  });

  protected readonly porCategoria = computed<Barra[]>(() =>
    (this.reporte()?.porCategoria ?? []).map(({ nombre, total, cantidad }) => ({
      nombre: CATEGORIAS[nombre],
      valor: total,
      texto: enPesos(total),
      detalle: cuantos(cantidad),
    })),
  );
  protected readonly porPersona = computed<Barra[]>(() =>
    (this.reporte()?.porPersona ?? []).map(({ nombre, total, cantidad }) => ({
      nombre,
      valor: total,
      texto: enPesos(total),
      detalle: cuantos(cantidad),
    })),
  );
}
