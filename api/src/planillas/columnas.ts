import type { DatosGasto } from '../gastos/datos-gasto';
import type { Categoria, Estado } from '../gastos/gasto.schema';

/** Las columnas de la planilla, en orden. Las usan la lectura, la plantilla y la descarga. */
export const COLUMNAS: {
  campo: keyof DatosGasto;
  titulo: string;
  ancho: number;
  obligatoria: boolean;
}[] = [
  { campo: 'fecha', titulo: 'Fecha', ancho: 12, obligatoria: true },
  { campo: 'tipo', titulo: 'Tipo', ancho: 10, obligatoria: true },
  { campo: 'proveedor', titulo: 'Proveedor', ancho: 32, obligatoria: true },
  { campo: 'rut', titulo: 'RUT', ancho: 14, obligatoria: false },
  { campo: 'numero', titulo: 'Número', ancho: 12, obligatoria: false },
  { campo: 'categoria', titulo: 'Categoría', ancho: 16, obligatoria: true },
  { campo: 'total', titulo: 'Total', ancho: 12, obligatoria: true },
  { campo: 'iva', titulo: 'IVA', ancho: 12, obligatoria: false },
];

export const NOMBRE_CATEGORIA: Record<Categoria, string> = {
  transporte: 'Transporte',
  combustible: 'Combustible',
  alimentacion: 'Alimentación',
  alojamiento: 'Alojamiento',
  materiales: 'Materiales',
  otros: 'Otros',
};

export const NOMBRE_ESTADO: Record<Estado, string> = {
  borrador: 'Borrador',
  enviado: 'Enviado',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
};
