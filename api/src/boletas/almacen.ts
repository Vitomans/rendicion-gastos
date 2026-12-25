import type { Imagen } from './lector';

/** Dónde quedan las fotos. Hay dos: MongoDB y S3, según FILA en el .env. */
export abstract class Almacen {
  abstract guardar(clave: string, imagen: Imagen, venceEn: Date): Promise<void>;
  /** La foto, o null si ya se borró */
  abstract abrir(clave: string): Promise<Imagen | null>;
  abstract borrar(claves: string[]): Promise<void>;
}
