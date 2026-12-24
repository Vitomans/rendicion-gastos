export const TIPOS = { boleta: 'Boleta', factura: 'Factura' } as const;
export type Tipo = keyof typeof TIPOS;

export const CATEGORIAS = {
  transporte: 'Transporte',
  combustible: 'Combustible',
  alimentacion: 'Alimentación',
  alojamiento: 'Alojamiento',
  materiales: 'Materiales',
  otros: 'Otros',
} as const;
export type Categoria = keyof typeof CATEGORIAS;

export const ESTADOS = {
  borrador: 'Borrador',
  enviado: 'Enviado',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
} as const;
export type Estado = keyof typeof ESTADOS;

export const ACCIONES = {
  creado: 'Creado',
  editado: 'Editado',
  enviado: 'Enviado',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
} as const;

/** Los datos que se escriben en el formulario */
export interface DatosGasto {
  tipo: Tipo;
  proveedor: string;
  rut: string | null;
  numero: string | null;
  fecha: string;
  total: number;
  iva: number | null;
  categoria: Categoria;
}

export interface Gasto extends DatosGasto {
  id: string;
  estado: Estado;
  autor: { id: string; nombre: string };
  historial: { accion: keyof typeof ACCIONES; quien: string; cuando: string }[];
  /** Lo decide la API: es propio y sigue en borrador */
  sePuedeCambiar: boolean;
}
