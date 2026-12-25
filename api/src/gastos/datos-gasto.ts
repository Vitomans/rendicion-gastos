import { z } from 'zod';
import { CATEGORIAS, ESTADOS } from './gasto.schema';

const TOTAL_MAXIMO = 99_999_999;

const monto = (minimo: number) =>
  z
    .number({ error: 'escribe un monto en pesos' })
    .int('escribe el monto sin decimales')
    .min(minimo, `el monto mínimo es ${minimo}`)
    .max(TOTAL_MAXIMO, 'el monto es demasiado alto');

/** Acepta "12.345.678-5" o "12345678-5" y siempre guarda "12345678-5". */
const rut = z
  .string({ error: 'escribe el RUT' })
  .trim()
  .regex(/^(\d{1,2}(\.\d{3}){2}|\d{7,8})-[\dkK]$/, 'escribe el RUT así: 12.345.678-5')
  .transform((texto) => texto.replaceAll('.', '').toUpperCase());

const numero = z
  .string({ error: 'escribe el número del documento' })
  .trim()
  .min(1, 'escribe el número del documento')
  .max(20, 'el número es demasiado largo');

const comunes = {
  proveedor: z
    .string({ error: 'escribe el proveedor' })
    .trim()
    .min(1, 'escribe el proveedor')
    .max(120, 'el nombre es demasiado largo'),
  fecha: z.iso.date({ error: 'escribe una fecha válida' }),
  total: monto(1),
  categoria: z.enum(CATEGORIAS, { error: 'elige una categoría' }),
};

/** En una boleta puede faltar el RUT, el número o el IVA. En una factura son obligatorios. */
export const esquemaGasto = z.discriminatedUnion(
  'tipo',
  [
    z.object({
      tipo: z.literal('boleta'),
      ...comunes,
      rut: rut.nullable().default(null),
      numero: numero.nullable().default(null),
      iva: monto(0).nullable().default(null),
    }),
    z.object({ tipo: z.literal('factura'), ...comunes, rut, numero, iva: monto(0) }),
  ],
  { error: 'elige boleta o factura' },
);
export type DatosGasto = z.infer<typeof esquemaGasto>;

/** Al crear también puede venir la foto que se subió antes. Al editar no se cambia. */
export const esquemaNuevoGasto = esquemaGasto.and(
  z.object({
    foto: z
      .string()
      .regex(/^[0-9a-f]{24}$/i, 'esa foto no existe')
      .nullable()
      .default(null),
  }),
);
export type NuevoGasto = z.infer<typeof esquemaNuevoGasto>;

export const esquemaRechazo = z.object({
  motivo: z
    .string({ error: 'escribe el motivo' })
    .trim()
    .min(1, 'escribe el motivo')
    .max(300, 'el motivo es demasiado largo'),
});
export type Rechazo = z.infer<typeof esquemaRechazo>;

/** Un mes, como "2026-12" */
export const esquemaMes = z
  .string({ error: 'ese mes no existe' })
  .regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'ese mes no existe');

export const esquemaFiltros = z.object({
  estado: z.enum(ESTADOS, { error: 'ese estado no existe' }).optional(),
  categoria: z.enum(CATEGORIAS, { error: 'esa categoría no existe' }).optional(),
  mes: esquemaMes.optional(),
});
export type Filtros = z.infer<typeof esquemaFiltros>;

export const esquemaId = z.string().regex(/^[0-9a-f]{24}$/i, 'ese gasto no existe');
