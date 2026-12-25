import type { Consulta } from './consulta';

/** Convierte una pregunta en una consulta. La API no sabe si es una IA o uno de mentira. */
export abstract class Traductor {
  /** Devuelve null si la pregunta no se puede responder sumando gastos. */
  abstract traducir(pregunta: string, hoy: string): Promise<Consulta | null>;
}
