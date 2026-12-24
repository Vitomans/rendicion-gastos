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
  historial: {
    accion: keyof typeof ACCIONES;
    quien: string;
    cuando: string;
    motivo: string | null;
  }[];
  /** Lo que las reglas de la API encontraron raro. Avisan, pero no impiden enviar ni aprobar. */
  avisos: { regla: string; mensaje: string }[];
  /** El otro gasto con el mismo documento, si se puede abrir */
  repetidoDe: string | null;
  /** Qué puede hacer con este gasto quien lo está mirando. Lo decide la API. */
  permisos: { editar: boolean; borrar: boolean; enviar: boolean; revisar: boolean };
}
