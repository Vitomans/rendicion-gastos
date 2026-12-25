import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { diaEnChile } from '../gastos/fechas';
import { CuotasService } from '../ia/cuotas.service';
import { IAOcupada } from '../ia/ia-ocupada';
import { Almacen } from './almacen';
import { claveDe, Foto } from './foto.schema';
import { interpretar, type Lectura } from './interpretar';
import { type Imagen, Lector } from './lector';

/** Si algo falla no es un error: la foto queda guardada, se explica qué pasó y se sigue a mano. */
export type Resultado =
  (Lectura & { problema: null }) | { datos: null; dudas: Lectura['dudas']; problema: string };

export const conProblema = (problema: string): Resultado => ({ datos: null, dudas: {}, problema });

const OCUPADA = 'La IA está ocupada. Prueba de nuevo en un minuto o completa los datos a mano.';
const NO_PUDO = 'La IA no pudo leer la foto. Completa los datos a mano.';

/** Lee las fotos con la IA: en el momento, o cuando les toca en la fila. */
@Injectable()
export class LecturasService {
  private readonly registro = new Logger(LecturasService.name);

  constructor(
    @InjectModel(Foto.name) private readonly fotos: Model<Foto>,
    private readonly almacen: Almacen,
    private readonly cuotas: CuotasService,
    private readonly lector: Lector,
  ) {}

  /** Lee sin fila. Si la IA está ocupada, no se espera: esa lectura se devuelve y se avisa. */
  async leerAhora(espacio: string, imagen: Imagen): Promise<Resultado> {
    return (await this.leer(imagen)) ?? (await this.rendirse(espacio));
  }

  /**
   * Lee una foto de la fila y guarda el resultado, que la página está esperando.
   * Devuelve false si la IA está ocupada: la foto tiene que volver a la fila.
   */
  async leerDeLaFila(id: string, esElUltimoIntento: boolean): Promise<boolean> {
    const foto = await this.fotos.findById(id);
    // SQS puede entregar un mensaje dos veces, y el visitante pudo salir y borrar todo
    if (!foto || foto.resultado) return true;
    const espacio = foto.espacio.toString();
    const imagen = await this.almacen.abrir(claveDe(foto));

    let resultado = imagen ? await this.leer(imagen) : conProblema(NO_PUDO);
    if (!resultado) {
      if (!esElUltimoIntento) return false;
      resultado = await this.rendirse(espacio);
    }
    await this.guardar(foto._id, resultado);
    return true;
  }

  async guardar(_id: Types.ObjectId, resultado: Resultado): Promise<void> {
    await this.fotos.updateOne({ _id }, { resultado });
  }

  /** Devuelve null si la IA está ocupada. */
  private async leer(imagen: Imagen): Promise<Resultado | null> {
    try {
      const lectura = interpretar(await this.lector.leer(imagen), diaEnChile(new Date()));
      return lectura
        ? { ...lectura, problema: null }
        : conProblema('No encontramos una boleta en la foto. Prueba con otra o complétala a mano.');
    } catch (error) {
      this.registro.warn(`No se pudo leer una boleta: ${String(error)}`);
      return error instanceof IAOcupada ? null : conProblema(NO_PUDO);
    }
  }

  private async rendirse(espacio: string): Promise<Resultado> {
    await this.cuotas.devolver({ espacio }, 'lectura');
    return conProblema(OCUPADA);
  }
}
