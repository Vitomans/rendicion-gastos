import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { diaEnChile } from '../gastos/fechas';
import type { Usuario } from '../sesion/usuario';
import { CuotasService } from '../ia/cuotas.service';
import { IAOcupada } from '../ia/ia-ocupada';
import { type Ejemplo, lecturaDeEjemplo } from './ejemplos';
import { Foto } from './foto.schema';
import { tipoDeImagen } from './imagen';
import { interpretar, type Lectura } from './interpretar';
import { type Imagen, Lector } from './lector';

/** Tope por visitante, para que nadie llene la base de datos gratis. */
export const FOTOS_POR_ESPACIO = 20;

/** Si algo falla no es un error: la foto queda guardada, se explica qué pasó y se sigue a mano. */
export type Resultado =
  | (Lectura & { foto: string; problema: null })
  | { foto: string; datos: null; dudas: Lectura['dudas']; problema: string };

@Injectable()
export class BoletasService {
  private readonly registro = new Logger(BoletasService.name);

  constructor(
    @InjectModel(Foto.name) private readonly fotos: Model<Foto>,
    private readonly cuotas: CuotasService,
    private readonly lector: Lector,
  ) {}

  /** Guarda la foto y lee sus datos. Un ejemplo ya viene leído y no gasta cuota. */
  async leer(usuario: Usuario, datos: Buffer, ejemplo?: Ejemplo): Promise<Resultado> {
    const tipo = tipoDeImagen(datos);
    if (!tipo) throw new BadRequestException('Sube una foto en JPG o PNG.');

    const espacio = new Types.ObjectId(usuario.espacio);
    if ((await this.fotos.countDocuments({ espacio })) >= FOTOS_POR_ESPACIO) {
      throw new ConflictException(`Esta demo guarda hasta ${FOTOS_POR_ESPACIO} fotos.`);
    }
    const { _id } = await this.fotos.create({
      espacio,
      autor: usuario.id,
      tipo,
      datos,
      venceEn: usuario.venceEn,
    });
    const foto = _id.toString();

    const hoy = diaEnChile(new Date());
    const lectura = ejemplo
      ? interpretar(lecturaDeEjemplo(ejemplo, hoy), hoy)
      : await this.leerConIA(usuario, { datos, tipo }, hoy);
    if (typeof lectura === 'string') return { foto, datos: null, dudas: {}, problema: lectura };
    if (!lectura) {
      const problema = 'No encontramos una boleta en la foto. Prueba con otra o complétala a mano.';
      return { foto, datos: null, dudas: {}, problema };
    }
    return { foto, ...lectura, problema: null };
  }

  /** Marca la foto como usada. Buscar y marcar es un solo paso: no puede quedar en dos gastos. */
  async usar(usuario: Usuario, id: string): Promise<Types.ObjectId> {
    const foto = await this.fotos
      .findOneAndUpdate(
        {
          _id: id,
          espacio: new Types.ObjectId(usuario.espacio),
          autor: usuario.id,
          usada: false,
        },
        { usada: true },
      )
      .select('_id');
    if (!foto) throw new ConflictException('Esa foto ya está en otro gasto o se borró.');
    return foto._id;
  }

  /** Quien llama ya revisó que el usuario puede ver el gasto de esta foto. */
  async ver(id: Types.ObjectId): Promise<Imagen> {
    const foto = await this.fotos.findById(id);
    if (!foto) throw new NotFoundException('No encontramos esa foto.');
    return { datos: foto.datos, tipo: foto.tipo };
  }

  async borrar(id: Types.ObjectId): Promise<void> {
    await this.fotos.deleteOne({ _id: id });
  }

  async borrarEspacio(espacio: string): Promise<void> {
    await this.fotos.deleteMany({ espacio: new Types.ObjectId(espacio) });
  }

  /** Devuelve la lectura, null si no parece una boleta, o un texto que explica qué falló. */
  private async leerConIA(
    usuario: Usuario,
    imagen: Imagen,
    hoy: string,
  ): Promise<Lectura | string | null> {
    const sinCupo = await this.cuotas.apartar(usuario, 'lectura');
    if (sinCupo) return sinCupo;
    try {
      return interpretar(await this.lector.leer(imagen), hoy);
    } catch (error) {
      this.registro.warn(`No se pudo leer una boleta: ${String(error)}`);
      if (error instanceof IAOcupada) {
        await this.cuotas.devolver(usuario, 'lectura');
        return 'La IA está ocupada. Prueba de nuevo en un minuto o completa los datos a mano.';
      }
      return 'La IA no pudo leer la foto. Completa los datos a mano.';
    }
  }
}
