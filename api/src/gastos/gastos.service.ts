import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { Usuario } from '../sesion/usuario';
import type { DatosGasto, Filtros } from './datos-gasto';
import { EJEMPLOS, historialDe } from './ejemplos';
import { diaEnChile, restarDias } from './fechas';
import { Gasto, type Movimiento } from './gasto.schema';

/** Tope por visitante, para que nadie llene la base de datos gratis. */
export const MAXIMO_POR_ESPACIO = 200;

const movimiento = (accion: Movimiento['accion'], quien: string): Movimiento => ({
  accion,
  quien,
  cuando: new Date(),
});

/** Lo que un usuario puede ver. Todas las búsquedas parten de aquí. */
function visiblesPara({ espacio, rol, id }: Usuario) {
  return {
    espacio: new Types.ObjectId(espacio),
    ...(rol === 'trabajador' && { 'autor.id': id }),
  };
}

/** Lo que un usuario puede cambiar: lo suyo, y solo mientras es borrador. */
const cambiablesPor = (usuario: Usuario) => ({
  ...visiblesPara(usuario),
  'autor.id': usuario.id,
  estado: 'borrador' as const,
});

function aRespuesta(gasto: Gasto, usuario: Usuario) {
  const { _id, espacio: _espacio, venceEn: _venceEn, ...datos } = gasto;
  return {
    id: _id.toString(),
    ...datos,
    /** La página muestra los botones según esto: la regla vive solo en la API */
    sePuedeCambiar: gasto.estado === 'borrador' && gasto.autor.id === usuario.id,
  };
}

@Injectable()
export class GastosService {
  constructor(@InjectModel(Gasto.name) private readonly gastos: Model<Gasto>) {}

  async listar(usuario: Usuario, filtros: Filtros) {
    const encontrados = await this.gastos
      .find({ ...visiblesPara(usuario), ...filtros })
      .sort({ fecha: -1, _id: -1 })
      .lean();
    return encontrados.map((gasto) => aRespuesta(gasto, usuario));
  }

  async ver(usuario: Usuario, id: string) {
    const gasto = await this.gastos.findOne({ ...visiblesPara(usuario), _id: id }).lean();
    // Mismo mensaje si no existe o si es de otra persona: así no se revela que existe
    if (!gasto) throw new NotFoundException('No encontramos ese gasto.');
    return aRespuesta(gasto, usuario);
  }

  async crear(usuario: Usuario, datos: DatosGasto) {
    const espacio = new Types.ObjectId(usuario.espacio);
    if ((await this.gastos.countDocuments({ espacio })) >= MAXIMO_POR_ESPACIO) {
      throw new ConflictException(`Esta demo guarda hasta ${MAXIMO_POR_ESPACIO} gastos.`);
    }
    const gasto = await this.gastos.create({
      ...datos,
      espacio,
      autor: { id: usuario.id, nombre: usuario.nombre },
      historial: [movimiento('creado', usuario.nombre)],
      venceEn: usuario.venceEn,
    });
    return aRespuesta(gasto.toObject(), usuario);
  }

  async editar(usuario: Usuario, id: string, datos: DatosGasto) {
    // La condición va en la misma búsqueda: si el estado cambia justo antes, no se edita
    const gasto = await this.gastos
      .findOneAndUpdate(
        { ...cambiablesPor(usuario), _id: id },
        { $set: datos, $push: { historial: movimiento('editado', usuario.nombre) } },
        { returnDocument: 'after', runValidators: true },
      )
      .lean();
    if (!gasto) return this.explicarPorQueNo(usuario, id);
    return aRespuesta(gasto, usuario);
  }

  async borrar(usuario: Usuario, id: string): Promise<void> {
    const { deletedCount } = await this.gastos.deleteOne({ ...cambiablesPor(usuario), _id: id });
    if (!deletedCount) await this.explicarPorQueNo(usuario, id);
  }

  /** Llena el espacio de un visitante nuevo con gastos inventados de los últimos días. */
  async crearEjemplos(espacio: string, venceEn: Date): Promise<void> {
    const ahora = new Date();
    const hoy = diaEnChile(ahora);
    await this.gastos.insertMany(
      EJEMPLOS.map((ejemplo) => {
        const { autor, estado, hace, datos } = ejemplo;
        const fecha = restarDias(hoy, hace);
        return {
          ...datos,
          espacio,
          autor,
          estado,
          fecha,
          historial: historialDe(ejemplo, fecha, ahora),
          venceEn,
        };
      }),
    );
  }

  async borrarEspacio(espacio: string): Promise<void> {
    await this.gastos.deleteMany({ espacio });
  }

  private async explicarPorQueNo(usuario: Usuario, id: string): Promise<never> {
    await this.ver(usuario, id); // responde 404 si no existe o no es suyo
    throw new ConflictException('Solo se puede cambiar un gasto mientras es borrador.');
  }
}
