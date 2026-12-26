import { z } from 'zod';
import { CATEGORIAS, ESTADOS } from '../gastos/gasto.schema';

// Una consulta dice qué gastos mirar y qué calcular. La IA convierte la pregunta en esto, y nada más:
// buscar y sumar lo hace el código, así que un número inventado no puede llegar a la respuesta.

export const MEDIDAS = ['total', 'cantidad', 'promedio', 'mayor'] as const;
export type Medida = (typeof MEDIDAS)[number];

export const GRUPOS = ['categoria', 'persona', 'proveedor', 'mes', 'estado'] as const;
export type Grupo = (typeof GRUPOS)[number];

/**
 * Un campo que falta es una condición que nadie pidió: queda en null. Uno que no existe se rechaza,
 * porque responder sin esa condición sería responder otra cosa.
 */
export const esquemaConsulta = z.strictObject({
  medida: z
    .enum(MEDIDAS)
    .describe(
      'total: cuánto se gastó. cantidad: cuántos gastos. mayor: solo para encontrar un gasto, el más caro. ' +
        '"Quién gastó más" o "en qué se gasta más" es total con agrupar',
    ),
  categoria: z.enum(CATEGORIAS).nullable().default(null),
  estado: z
    .enum(ESTADOS)
    .nullable()
    .default(null)
    .describe('enviado: por revisar o pendiente. null si no se pregunta por un estado'),
  persona: z
    .string()
    .nullable()
    .default(null)
    .describe('Nombre de un compañero, si se pregunta por alguien'),
  proveedor: z
    .string()
    .nullable()
    .default(null)
    .describe('Nombre del negocio, si se pregunta por uno'),
  desde: z
    .string()
    .nullable()
    .default(null)
    .describe('Primer día, como AAAA-MM-DD. null si no hay período'),
  hasta: z
    .string()
    .nullable()
    .default(null)
    .describe('Último día, como AAAA-MM-DD. null si no hay período'),
  montoMinimo: z.int().min(0).nullable().default(null).describe('En pesos: "50 mil" es 50000'),
  montoMaximo: z.int().min(0).nullable().default(null).describe('En pesos'),
  agrupar: z
    .enum(GRUPOS)
    .nullable()
    .default(null)
    .describe('Para comparar o preguntar quién, en qué o cuándo. null si no se compara'),
});
export type Consulta = z.infer<typeof esquemaConsulta>;

/** Una consulta sin condiciones, para completar solo lo que haga falta. */
export const TODO: Consulta = esquemaConsulta.parse({ medida: 'total' });
