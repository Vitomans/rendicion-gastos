import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { diaEnChile } from '../gastos/fechas';
import { CuotasService } from '../ia/cuotas.service';
import type { Usuario } from '../sesion/usuario';
import { Almacen } from './almacen';
import { type Ejemplo, lecturaDeEjemplo } from './ejemplos';
import { Fila } from './fila';
import { claveDe, Foto } from './foto.schema';
import { tipoDeImagen } from './imagen';
import { interpretar } from './interpretar';
import type { Imagen } from './lector';
import { conProblema, LecturasService, type Resultado } from './lecturas.service';

/** Tope por visitante, para que nadie llene el espacio gratis. */
export const FOTOS_POR_ESPACIO = 20;

/** Lo que ve la página. Mientras "leyendo" es true, tiene que volver a preguntar. */
export type Respuesta = { foto: string } & (
  | ({ leyendo: false } & Resultado)
  | { leyendo: true; datos: null; dudas: Record<string, never>; problema: null }
);

@Injectable()
export class BoletasService {
  private readonly registro = new Logger(BoletasService.name);

  constructor(
    @InjectModel(Foto.name) private readonly fotos: Model<Foto>,
    private readonly almacen: Almacen,
    private readonly lecturas: LecturasService,
    private readonly cuotas: CuotasService,
    /** null si las fotos se leen en el momento */
    @Inject(Fila) private readonly fila: Fila | null,
  ) {}

  /** Guarda la foto y la lee, o la deja en la fila. Un ejemplo ya viene leído y no gasta cuota. */
  async subir(usuario: Usuario, datos: Buffer, ejemplo?: Ejemplo): Promise<Respuesta> {
    const tipo = tipoDeImagen(datos);
    if (!tipo) throw new BadRequestException('Sube una foto en JPG o PNG.');

    const espacio = new Types.ObjectId(usuario.espacio);
    if ((await this.fotos.countDocuments({ espacio })) >= FOTOS_POR_ESPACIO) {
      throw new ConflictException(`Esta demo guarda hasta ${FOTOS_POR_ESPACIO} fotos.`);
    }
    const { venceEn } = usuario;
    const foto = { _id: new Types.ObjectId(), espacio };
    await this.almacen.guardar(claveDe(foto), { datos, tipo }, venceEn);
    await this.fotos.create({ ...foto, autor: usuario.id, venceEn });

    const resultado = ejemplo
      ? leerEjemplo(ejemplo)
      : await this.leerConIA(usuario, foto._id, { datos, tipo });
    if (resultado) await this.lecturas.guardar(foto._id, resultado);
    return comoRespuesta(foto._id, resultado);
  }

  /** Cómo va la lectura de una foto que quedó en la fila. */
  async consultar(usuario: Usuario, id: string): Promise<Respuesta> {
    const foto = await this.fotos
      .findOne({
        _id: id,
        espacio: new Types.ObjectId(usuario.espacio),
        autor: usuario.id,
      })
      .lean();
    if (!foto) throw new NotFoundException('No encontramos esa foto.');
    return comoRespuesta(foto._id, foto.resultado);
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
    const foto = await this.fotos.findById(id).lean();
    const imagen = foto && (await this.almacen.abrir(claveDe(foto)));
    if (!imagen) throw new NotFoundException('No encontramos esa foto.');
    return imagen;
  }

  async borrar(id: Types.ObjectId): Promise<void> {
    const foto = await this.fotos.findById(id).lean();
    if (foto) await this.borrarFotos([foto]);
  }

  async borrarEspacio(espacio: string): Promise<void> {
    await this.borrarFotos(await this.fotos.find({ espacio: new Types.ObjectId(espacio) }).lean());
  }

  /** Primero el archivo: si falla, la foto sigue anotada y no queda un archivo perdido. */
  private async borrarFotos(fotos: Foto[]): Promise<void> {
    await this.almacen.borrar(fotos.map(claveDe));
    await this.fotos.deleteMany({ _id: { $in: fotos.map(({ _id }) => _id) } });
  }

  /** Devuelve null si la foto quedó en la fila. */
  private async leerConIA(
    usuario: Usuario,
    id: Types.ObjectId,
    imagen: Imagen,
  ): Promise<Resultado | null> {
    const sinCupo = await this.cuotas.apartar(usuario, 'lectura');
    if (sinCupo) return conProblema(sinCupo);
    if (!this.fila) return this.lecturas.leerAhora(usuario.espacio, imagen);
    try {
      await this.fila.poner(id.toString());
      return null;
    } catch (error) {
      this.registro.error(`No se pudo poner una foto en la fila: ${String(error)}`);
      await this.cuotas.devolver(usuario, 'lectura');
      return conProblema('No se pudo leer la foto ahora. Completa los datos a mano.');
    }
  }
}

function leerEjemplo(ejemplo: Ejemplo): Resultado {
  const hoy = diaEnChile(new Date());
  const lectura = interpretar(lecturaDeEjemplo(ejemplo, hoy), hoy);
  if (!lectura) throw new Error(`El ejemplo ${ejemplo} no se entiende`);
  return { ...lectura, problema: null };
}

const comoRespuesta = (id: Types.ObjectId, resultado: Resultado | null): Respuesta =>
  resultado
    ? { foto: id.toString(), leyendo: false, ...resultado }
    : { foto: id.toString(), leyendo: true, datos: null, dudas: {}, problema: null };
