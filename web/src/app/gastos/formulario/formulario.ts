import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  maxLength,
  required,
  TreeValidationResult,
  validate,
  ValidationError,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../mensaje-de-error';
import { leerPesos } from '../formatos';
import { CATEGORIAS, Gasto, TIPOS } from '../gasto';
import { GastosService } from '../gastos.service';
import { Campo } from './campo';
import { aDatos, aFormulario, DatosFormulario, formularioVacio } from './datos-formulario';

const RUT = /^(\d{1,2}(\.\d{3}){2}|\d{7,8})-[\dkK]$/;
const TOTAL_MAXIMO = 99_999_999;

/** Sirve para crear (/gastos/nuevo) y para editar (/gastos/:id/editar). */
@Component({
  selector: 'app-formulario',
  imports: [Campo, FormField, FormRoot, RouterLink],
  styleUrl: './formulario.css',
  templateUrl: './formulario.html',
})
export class Formulario {
  private readonly servicio = inject(GastosService);
  private readonly router = inject(Router);

  /** Viene en la dirección solo al editar. */
  readonly id = input<string>();

  protected readonly tipos = Object.entries(TIPOS);
  protected readonly categorias = Object.entries(CATEGORIAS);
  protected readonly error = signal('');

  protected readonly gasto = httpResource<Gasto>(() => {
    const id = this.id();
    return id ? `/api/gastos/${id}` : undefined;
  });
  protected readonly errorAlCargar = computed(() => {
    const error = this.gasto.error();
    if (error) return mensajeDeError(error);
    const cambiable = !this.gasto.hasValue() || this.gasto.value().permisos.editar;
    return cambiable ? '' : 'Este gasto ya se envió y no se puede cambiar.';
  });

  /** Los campos parten vacíos y se llenan solos cuando llega el gasto que se va a editar. */
  private readonly datos = linkedSignal<DatosFormulario>(() =>
    this.gasto.hasValue() ? aFormulario(this.gasto.value()) : formularioVacio(),
  );
  protected readonly esFactura = computed(() => this.datos().tipo === 'factura');

  // Estas revisiones ayudan a quien escribe. La API vuelve a revisar todo.
  protected readonly formulario = form(
    this.datos,
    (g) => {
      const enFactura = () => this.esFactura();
      validate(g.proveedor, ({ value }) =>
        value().trim() ? undefined : { kind: 'vacio', message: 'Escribe el proveedor.' },
      );
      maxLength(g.proveedor, 120, { message: 'El nombre es demasiado largo.' });
      required(g.fecha, { message: 'Elige la fecha del documento.' });
      required(g.categoria, { message: 'Elige una categoría.' });
      required(g.total, { message: 'Escribe el total.' });
      validate(g.total, ({ value }) => revisarMonto(value(), 1));

      required(g.rut, { when: enFactura, message: 'Una factura lleva el RUT del proveedor.' });
      validate(g.rut, ({ value }) =>
        !value().trim() || RUT.test(value().trim())
          ? undefined
          : { kind: 'rut', message: 'Escribe el RUT así: 12.345.678-5' },
      );
      required(g.numero, { when: enFactura, message: 'Una factura lleva número.' });
      maxLength(g.numero, 20, { message: 'El número es demasiado largo.' });
      required(g.iva, { when: enFactura, message: 'Una factura lleva IVA. Si es exenta, pon 0.' });
      validate(g.iva, ({ value }) => revisarMonto(value(), 0));
    },
    {
      submission: {
        action: () => this.guardar(),
        onInvalid: (campos) => campos().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  private async guardar(): Promise<TreeValidationResult> {
    this.error.set('');
    const id = this.id();
    const datos = aDatos(this.datos());
    try {
      const pedido = id ? this.servicio.editar(id, datos) : this.servicio.crear(datos);
      const guardado = await firstValueFrom(pedido);
      await this.router.navigate(['/gastos', guardado.id]);
      return undefined;
    } catch (error) {
      this.error.set(mensajeDeError(error));
      return this.erroresDeLaApi(error);
    }
  }

  /** Si la API dice qué campo está mal, el error se muestra en ese campo. */
  private erroresDeLaApi(error: unknown): ValidationError.WithOptionalFieldTree[] {
    const errores: Record<string, string> =
      (error instanceof HttpErrorResponse && error.error?.errores) || {};
    return (Object.keys(this.datos()) as (keyof DatosFormulario)[])
      .filter((campo) => errores[campo])
      .map((campo) => ({
        fieldTree: this.formulario[campo],
        kind: 'api',
        message: errores[campo],
      }));
  }
}

function revisarMonto(texto: string, minimo: number) {
  if (!texto.trim()) return undefined;
  const monto = leerPesos(texto);
  if (monto === null) return { kind: 'monto', message: 'Escribe el monto así: 12.500' };
  if (monto < minimo) return { kind: 'minimo', message: 'El monto debe ser mayor que 0.' };
  if (monto > TOTAL_MAXIMO) return { kind: 'maximo', message: 'El monto es demasiado alto.' };
  return undefined;
}
