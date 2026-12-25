import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, type QueryFilter, Types, type UpdateQuery } from 'mongoose';
import { BoletasService } from '../boletas/boletas.service';
import type { Usuario } from '../sesion/usuario';
import type { DatosGasto, Filtros, NuevoGasto } from './datos-gasto';
import { EJEMPLOS, historialDe } from './ejemplos';
import { diaEnChile, finDeMes, restarDias } from './fechas';
import { Gasto, type Movimiento } from './gasto.schema';
import { type Aviso, buscarRepetido, type GastoARevisar, revisar } from './reglas';

/** Tope por visitante, para que nadie llene la base de datos gratis. */
export const MAXIMO_POR_ESPACIO = 200;

const movimiento = (
  accion: Movimiento['accion'],
  quien: string,
  motivo: string | null = null,
): Movimiento => ({ accion, quien, cuando: new Date(), motivo });

/**
 * Lo que un usuario puede ver. Todas las búsquedas parten de aquí.
 * El trabajador ve lo suyo. El jefe ve lo del equipo, menos los borradores: son privados hasta enviarlos.
 */
export function visiblesPara({ espacio, rol, id }: Usuario): QueryFilter<Gasto> {
  const delEspacio = { espacio: new Types.ObjectId(espacio) };
  return rol === 'trabajador'
    ? { ...delEspacio, 'autor.id': id }
    : { ...delEspacio, estado: { $ne: 'borrador' } };
}

/** Las fechas son textos "2026-12-24": en orden alfabético también quedan en orden de fecha. */
export const delMes = (mes: string): QueryFilter<Gasto> => ({
  fecha: { $gte: `${mes}-01`, $lte: finDeMes(mes) },
});

/** Las mismas reglas de los filtros de abajo, para que la página sepa qué botones mostrar. */
function permisosDe(gasto: Gasto, usuario: Usuario) {
  const esPropio = gasto.autor.id === usuario.id;
  const seEnvioAntes = gasto.historial.some((m) => m.accion === 'enviado');
  return {
    editar: esPropio && (gasto.estado === 'borrador' || gasto.estado === 'rechazado'),
    borrar: esPropio && gasto.estado === 'borrador' && !seEnvioAntes,
    enviar: esPropio && gasto.estado === 'borrador',
    revisar: !esPropio && usuario.rol === 'jefe' && gasto.estado === 'enviado',
  };
}

function aRespuesta(gasto: Gasto, usuario: Usuario, otros: GastoARevisar[]) {
  const { _id, espacio: _espacio, venceEn: _venceEn, foto, ...datos } = gasto;
  const avisos = revisar(gasto, otros, new Date());
  const repetido = avisos.some((a) => a.regla === 'repetido')
    ? buscarRepetido(gasto, otros)
    : undefined;
  const puedeVerlo = usuario.rol === 'jefe' || repetido?.autor.id === usuario.id;
  return {
    id: _id.toString(),
    ...datos,
    tieneFoto: Boolean(foto),
    avisos,
    /** El otro gasto con el mismo documento, solo si este usuario lo puede abrir */
    repetidoDe: repetido && puedeVerlo ? repetido._id.toString() : null,
    permisos: permisosDe(gasto, usuario),
  };
}

@Injectable()
export class GastosService {
  constructor(
    @InjectModel(Gasto.name) private readonly gastos: Model<Gasto>,
    private readonly boletas: BoletasService,
  ) {}

  async listar(usuario: Usuario, { mes, ...filtros }: Filtros) {
    const [encontrados, otros] = await Promise.all([
      this.gastos
        // Con $and, un filtro no puede reemplazar a lo que el usuario tiene permitido ver
        .find({ $and: [visiblesPara(usuario), filtros, mes ? delMes(mes) : {}] })
        .sort({ fecha: -1, _id: -1 })
        .lean(),
      this.paraComparar(usuario),
    ]);
    return encontrados.map((gasto) => aRespuesta(gasto, usuario, otros));
  }

  async ver(usuario: Usuario, id: string) {
    return this.responder(await this.buscar(usuario, id), usuario);
  }

  async verFoto(usuario: Usuario, id: string) {
    const { foto } = await this.buscar(usuario, id);
    if (!foto) throw new NotFoundException('Este gasto no tiene foto.');
    return this.boletas.ver(foto);
  }

  async crear(usuario: Usuario, { foto, ...datos }: NuevoGasto) {
    await this.revisarTope(usuario, 1);
    const gasto = await this.gastos.create({
      ...this.borrador(usuario, datos),
      foto: foto && (await this.boletas.usar(usuario, foto)),
    });
    return this.responder(gasto.toObject(), usuario);
  }

  /** Guarda todos o ninguno: si no caben, no queda la mitad. */
  async crearVarios(usuario: Usuario, datos: DatosGasto[]): Promise<void> {
    await this.revisarTope(usuario, datos.length);
    await this.gastos.insertMany(datos.map((d) => this.borrador(usuario, d)));
  }

  /** Los avisos que tendrían estos gastos si se guardaran, comparados también entre ellos. */
  async avisosDe(usuario: Usuario, nuevos: DatosGasto[]): Promise<Aviso[][]> {
    const anteriores = await this.paraComparar(usuario);
    const ahora = new Date();
    return nuevos.map((datos) => {
      const gasto: GastoARevisar = {
        ...this.borrador(usuario, datos),
        _id: new Types.ObjectId(),
        estado: 'borrador',
      };
      const avisos = revisar(gasto, anteriores, ahora);
      // Si dos filas son iguales, solo la segunda se marca como repetida
      anteriores.push(gasto);
      return avisos;
    });
  }

  /** Sirve para un borrador o para corregir uno rechazado, que vuelve a ser borrador. */
  editar(usuario: Usuario, id: string, datos: DatosGasto) {
    return this.cambiar(
      usuario,
      id,
      { 'autor.id': usuario.id, estado: { $in: ['borrador', 'rechazado'] } },
      {
        $set: { ...datos, estado: 'borrador' },
        $push: { historial: movimiento('editado', usuario.nombre) },
      },
      'Un gasto enviado o aprobado no se puede cambiar.',
    );
  }

  enviar(usuario: Usuario, id: string) {
    return this.cambiar(
      usuario,
      id,
      { 'autor.id': usuario.id, estado: 'borrador' },
      {
        $set: { estado: 'enviado' },
        $push: { historial: movimiento('enviado', usuario.nombre) },
      },
      'Solo se puede enviar un borrador.',
    );
  }

  /** Aprueba, o rechaza si se da un motivo. */
  resolver(usuario: Usuario, id: string, motivo: string | null) {
    const estado = motivo === null ? 'aprobado' : 'rechazado';
    return this.cambiar(
      usuario,
      id,
      // Nadie revisa sus propios gastos
      { 'autor.id': { $ne: usuario.id }, estado: 'enviado' },
      { $set: { estado }, $push: { historial: movimiento(estado, usuario.nombre, motivo) } },
      'Solo se puede revisar un gasto de otra persona que esté enviado.',
    );
  }

  async borrar(usuario: Usuario, id: string): Promise<void> {
    const borrado = await this.gastos.findOneAndDelete({
      ...visiblesPara(usuario),
      _id: id,
      'autor.id': usuario.id,
      estado: 'borrador',
      // Lo que el jefe ya vio no se borra: se perdería el historial
      'historial.accion': { $ne: 'enviado' },
    });
    if (borrado) {
      if (borrado.foto) await this.boletas.borrar(borrado.foto);
      return;
    }
    await this.ver(usuario, id);
    throw new ConflictException('Solo se puede borrar un borrador que nunca se envió.');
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
    await Promise.all([this.gastos.deleteMany({ espacio }), this.boletas.borrarEspacio(espacio)]);
  }

  private borrador({ espacio, id, nombre, venceEn }: Usuario, datos: DatosGasto) {
    return {
      ...datos,
      espacio: new Types.ObjectId(espacio),
      autor: { id, nombre },
      historial: [movimiento('creado', nombre)],
      venceEn,
    };
  }

  private async revisarTope({ espacio }: Usuario, nuevos: number): Promise<void> {
    const guardados = await this.gastos.countDocuments({ espacio: new Types.ObjectId(espacio) });
    if (guardados + nuevos > MAXIMO_POR_ESPACIO) {
      throw new ConflictException(`Esta demo guarda hasta ${MAXIMO_POR_ESPACIO} gastos.`);
    }
  }

  private async buscar(usuario: Usuario, id: string): Promise<Gasto> {
    const gasto = await this.gastos.findOne({ ...visiblesPara(usuario), _id: id }).lean();
    // Mismo mensaje si no existe o si es de otra persona: así no se revela que existe
    if (!gasto) throw new NotFoundException('No encontramos ese gasto.');
    return gasto;
  }

  /**
   * Cambia un gasto solo si cumple la condición. Buscar y cambiar es un solo paso en MongoDB:
   * si dos personas actúan a la vez, solo la primera lo logra.
   */
  private async cambiar(
    usuario: Usuario,
    id: string,
    condicion: QueryFilter<Gasto>,
    cambio: UpdateQuery<Gasto>,
    siNoSePuede: string,
  ) {
    const gasto = await this.gastos
      .findOneAndUpdate({ $and: [visiblesPara(usuario), { _id: id }, condicion] }, cambio, {
        returnDocument: 'after',
        runValidators: true,
      })
      .lean();
    if (gasto) return this.responder(gasto, usuario);
    await this.ver(usuario, id); // responde 404 si no existe o no lo puede ver
    throw new ConflictException(siNoSePuede);
  }

  private async responder(gasto: Gasto, usuario: Usuario) {
    return aRespuesta(gasto, usuario, await this.paraComparar(usuario));
  }

  /** Los gastos de todo el espacio, para buscar documentos repetidos. Son 200 como mucho. */
  private paraComparar({ espacio }: Usuario): Promise<GastoARevisar[]> {
    return this.gastos
      .find({ espacio: new Types.ObjectId(espacio) })
      .sort({ _id: 1 })
      .lean();
  }
}
