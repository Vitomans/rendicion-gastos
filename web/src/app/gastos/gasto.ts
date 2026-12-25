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

/** Lo que se leyó de una foto. Lo que no se pudo leer viene en null. */
export interface Lectura {
  /** El id de la foto que quedó guardada */
  foto: string;
  /** La foto está en la fila: hay que volver a preguntar */
  leyendo: boolean;
  datos: ({ [Campo in keyof DatosGasto]: DatosGasto[Campo] | null } & { tipo: Tipo }) | null;
  /** Qué conviene revisar, por campo */
  dudas: Partial<Record<keyof DatosGasto, string>>;
  /** Por qué no se pudo leer. Es null si se leyó. */
  problema: string | null;
}

export interface Aviso {
  regla: string;
  mensaje: string;
}

export interface Gasto extends DatosGasto {
  id: string;
  estado: Estado;
  tieneFoto: boolean;
  autor: { id: string; nombre: string };
  historial: {
    accion: keyof typeof ACCIONES;
    quien: string;
    cuando: string;
    motivo: string | null;
  }[];
  /** Lo que las reglas de la API encontraron raro. Avisan, pero no impiden enviar ni aprobar. */
  avisos: Aviso[];
  /** El otro gasto con el mismo documento, si se puede abrir */
  repetidoDe: string | null;
  /** Qué puede hacer con este gasto quien lo está mirando. Lo decide la API. */
  permisos: { editar: boolean; borrar: boolean; enviar: boolean; revisar: boolean };
}
