import type { Model } from 'mongoose';
import { Almacen } from './almacen';
import type { Archivo } from './archivo.schema';
import type { Imagen } from './lector';

/** Guarda las fotos en MongoDB. Así la demo funciona sin una cuenta de AWS. */
export class AlmacenMongo extends Almacen {
  constructor(private readonly archivos: Model<Archivo>) {
    super();
  }

  async guardar(clave: string, imagen: Imagen, venceEn: Date): Promise<void> {
    await this.archivos.create({ _id: clave, ...imagen, venceEn });
  }

  async abrir(clave: string): Promise<Imagen | null> {
    const archivo = await this.archivos.findById(clave);
    // Mongoose entrega su propia versión de Buffer: se pasa a una común
    return archivo && { datos: Buffer.from(archivo.datos), tipo: archivo.tipo };
  }

  async borrar(claves: string[]): Promise<void> {
    await this.archivos.deleteMany({ _id: { $in: claves } });
  }
}
