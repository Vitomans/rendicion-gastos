import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, type QueryFilter } from 'mongoose';
import { Gasto } from '../gastos/gasto.schema';
import { visiblesPara } from '../gastos/gastos.service';
import { simplificar } from '../gastos/textos';
import type { Usuario } from '../sesion/usuario';
import type { Grupo } from './consulta';

export interface Suma {
  total: number;
  cantidad: number;
}
export type SumaDeGrupo = Suma & { nombre: string };

/** Lo que cuenta como gastado. Un borrador todavía no se rinde y uno rechazado no se paga. */
export const CUENTAN: QueryFilter<Gasto> = { estado: { $in: ['enviado', 'aprobado'] } };

/** De dónde sale el nombre de cada grupo. Del texto "2026-12-24", el mes son las 7 primeras letras. */
const CLAVES: Record<Grupo, unknown> = {
  categoria: '$categoria',
  persona: '$autor.nombre',
  proveedor: '$proveedor',
  estado: '$estado',
  mes: { $substrBytes: ['$fecha', 0, 7] },
};

/** Las sumas las hace MongoDB, siempre sobre lo que el usuario puede ver. */
@Injectable()
export class CalculosService {
  constructor(@InjectModel(Gasto.name) private readonly gastos: Model<Gasto>) {}

  async sumar(usuario: Usuario, filtro: QueryFilter<Gasto>): Promise<Suma> {
    const [suma] = await this.agregar(usuario, filtro, null);
    return { total: suma?.total ?? 0, cantidad: suma?.cantidad ?? 0 };
  }

  /** Una suma por grupo, de la más alta a la más baja. */
  async sumarPor(
    usuario: Usuario,
    filtro: QueryFilter<Gasto>,
    grupo: Grupo,
  ): Promise<SumaDeGrupo[]> {
    const sumas = await this.agregar(usuario, filtro, CLAVES[grupo]);
    return sumas.map(({ _id, ...suma }) => ({ nombre: _id!, ...suma }));
  }

  masCaro(usuario: Usuario, filtro: QueryFilter<Gasto>) {
    return this.gastos
      .findOne({ $and: [visiblesPara(usuario), filtro] })
      .sort({ total: -1, fecha: -1 })
      .lean();
  }

  /** Los nombres que contienen un texto, sin importar tildes ni mayúsculas: "diego" es "Diego Fuentes". */
  async parecidos(
    usuario: Usuario,
    campo: 'proveedor' | 'autor.nombre',
    texto: string,
  ): Promise<string[]> {
    const nombres = (await this.gastos.distinct(campo, visiblesPara(usuario))) as string[];
    return nombres.filter((nombre) => simplificar(nombre).includes(simplificar(texto)));
  }

  private agregar(usuario: Usuario, filtro: QueryFilter<Gasto>, clave: unknown) {
    return this.gastos.aggregate<Suma & { _id: string | null }>([
      { $match: { $and: [visiblesPara(usuario), filtro] } },
      { $group: { _id: clave, total: { $sum: '$total' }, cantidad: { $sum: 1 } } },
      { $sort: { total: -1, _id: 1 } },
    ]);
  }
}
