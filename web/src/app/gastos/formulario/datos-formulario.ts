import { DatosGasto, Gasto, Lectura, Tipo } from '../gasto';
import { hoyEnChile, leerPesos, rutConPuntos } from '../formatos';

/** Lo que hay en los campos. Todo es texto, porque así se escribe. */
export interface DatosFormulario {
  tipo: Tipo;
  proveedor: string;
  rut: string;
  numero: string;
  fecha: string;
  total: string;
  iva: string;
  categoria: string;
}

export const formularioVacio = (): DatosFormulario => ({
  tipo: 'boleta',
  proveedor: '',
  rut: '',
  numero: '',
  fecha: hoyEnChile(),
  total: '',
  iva: '',
  categoria: '',
});

/** Lo que no se pudo leer queda vacío, también la fecha: poner la de hoy sería inventarla. */
export const aFormulario = (gasto: Gasto | NonNullable<Lectura['datos']>): DatosFormulario => ({
  tipo: gasto.tipo,
  proveedor: gasto.proveedor ?? '',
  rut: gasto.rut ? rutConPuntos(gasto.rut) : '',
  numero: gasto.numero ?? '',
  fecha: gasto.fecha ?? '',
  total: gasto.total === null ? '' : String(gasto.total),
  iva: gasto.iva === null ? '' : String(gasto.iva),
  categoria: gasto.categoria ?? '',
});

/** Prepara los datos para la API. Un campo vacío se manda como null. */
export const aDatos = (campos: DatosFormulario): DatosGasto => ({
  tipo: campos.tipo,
  proveedor: campos.proveedor,
  rut: campos.rut.trim() || null,
  numero: campos.numero.trim() || null,
  fecha: campos.fecha,
  // El formulario ya revisó que el total se entienda
  total: leerPesos(campos.total) ?? 0,
  iva: leerPesos(campos.iva),
  categoria: campos.categoria as DatosGasto['categoria'],
});
