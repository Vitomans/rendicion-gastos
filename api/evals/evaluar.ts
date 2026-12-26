import type { DatosLeidos, Lectura } from '../src/boletas/interpretar';
import type { Consulta } from '../src/reportes/consulta';

export const CAMPOS = [
  'tipo',
  'proveedor',
  'rut',
  'numero',
  'fecha',
  'total',
  'iva',
  'categoria',
] as const;
export type Campo = (typeof CAMPOS)[number];

/**
 * "avisado": está mal o falta, pero el formulario lo marca para revisar.
 * "callado": está mal o falta y nadie se entera. Es el error que importa.
 */
export type Nota = 'bien' | 'avisado' | 'callado';

/** Los nombres se comparan sin mayúsculas, tildes ni signos. */
const simple = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const igual = (a: unknown, b: unknown) =>
  typeof a === 'string' && typeof b === 'string' ? simple(a) === simple(b) : a === b;

/** Compara lo que quedó en el formulario con lo que dice la boleta. */
export function evaluarBoleta(
  espera: DatosLeidos | null,
  lectura: Lectura | null,
): Record<Campo, Nota> {
  const notaDe = (campo: Campo): Nota => {
    if (!espera) return lectura ? 'callado' : 'bien';
    // Sin lectura, la página explica que no pudo y se escribe a mano
    if (!lectura) return 'avisado';
    if (igual(lectura.datos[campo], espera[campo])) return 'bien';
    return lectura.dudas[campo] ? 'avisado' : 'callado';
  };
  return Object.fromEntries(CAMPOS.map((campo) => [campo, notaDe(campo)])) as Record<Campo, Nota>;
}

/** Una pregunta está bien si la consulta es exactamente una de las esperadas. */
export function evaluarPregunta(espera: (Consulta | null)[], consulta: Consulta | null): boolean {
  return espera.some((correcta) => {
    if (!correcta || !consulta) return correcta === consulta;
    const claves = Object.keys(correcta) as (keyof Consulta)[];
    return claves.every((clave) => igual(consulta[clave], correcta[clave]));
  });
}
