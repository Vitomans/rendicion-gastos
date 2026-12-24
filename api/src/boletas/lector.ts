export interface Imagen {
  datos: Buffer;
  tipo: 'image/jpeg' | 'image/png';
}

/** Quien lee la boleta. La API no sabe si es una IA o uno de mentira: así se puede cambiar. */
export abstract class Lector {
  /** Devuelve lo que se leyó, sin revisar: de eso se encarga interpretar(). */
  abstract leer(imagen: Imagen): Promise<unknown>;
}

/** Se llegó al límite de uso de la IA. No es una falla: más tarde vuelve a funcionar. */
export class LectorOcupado extends Error {}
