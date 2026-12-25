export interface Imagen {
  datos: Buffer;
  tipo: 'image/jpeg' | 'image/png';
}

/** Quien lee la boleta. La API no sabe si es una IA o uno de mentira: así se puede cambiar. */
export abstract class Lector {
  /** Devuelve lo que se leyó, sin revisar: de eso se encarga interpretar(). */
  abstract leer(imagen: Imagen): Promise<unknown>;
}
