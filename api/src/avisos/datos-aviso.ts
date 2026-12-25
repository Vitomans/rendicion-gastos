import { z } from 'zod';
import { ROLES } from '../sesion/usuario';
import { TIPOS_DE_AVISO } from './aviso.schema';

/** Cuántos gastos nombra un aviso como mucho */
export const MAXIMO_DE_GASTOS = 5;

const id = z.string().regex(/^[0-9a-f]{24}$/i, 'ese id no existe');

export const esquemaEspera = z.object({
  dias: z.coerce
    .number({ error: 'escribe los días' })
    .int('escribe los días sin decimales')
    .min(1, 'el mínimo es 1 día')
    .max(30, 'el máximo son 30 días'),
});

export const esquemaAviso = z.object({
  espacio: id,
  para: z.enum(ROLES),
  tipo: z.enum(TIPOS_DE_AVISO),
  titulo: z.string().trim().min(1).max(80),
  texto: z.string().trim().min(1).max(400),
  gastos: z.array(id).max(MAXIMO_DE_GASTOS).default([]),
});
export type NuevoAviso = z.infer<typeof esquemaAviso>;
