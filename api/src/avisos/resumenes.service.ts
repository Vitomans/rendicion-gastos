import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, type QueryFilter, Types } from 'mongoose';
import { diaEnChile, restarDias, semanaAnterior } from '../gastos/fechas';
import { type Categoria, Gasto } from '../gastos/gasto.schema';
import { NOMBRE_CATEGORIA } from '../planillas/columnas';
import { CUENTAN } from '../reportes/calculos.service';
import { PERSONAS, type Rol, ROLES } from '../sesion/usuario';
import { MAXIMO_DE_GASTOS } from './datos-aviso';

export interface Pendientes {
  espacio: string;
  para: Rol;
  cantidad: number;
  total: number;
  /** Los que llevan más tiempo esperando */
  gastos: string[];
}

export interface Semana {
  espacio: string;
  para: Rol;
  desde: string;
  hasta: string;
  cantidad: number;
  total: number;
  porRevisar: number;
  /** En qué categoría se gastó más */
  mayor: string;
}

/** Qué espera a cada uno: al jefe, lo enviado; al trabajador, lo que no ha enviado o debe corregir. */
const LE_TOCA: Record<Rol, QueryFilter<Gasto>> = {
  jefe: { 'autor.id': { $ne: PERSONAS.jefe.id }, estado: 'enviado' },
  trabajador: { 'autor.id': PERSONAS.trabajador.id, estado: { $in: ['borrador', 'rechazado'] } },
};

/** De quién son los gastos que se le resumen a cada uno. */
const LE_INTERESA: Record<Rol, QueryFilter<Gasto>> = {
  jefe: {},
  trabajador: { 'autor.id': PERSONAS.trabajador.id },
};

/**
 * Los datos que necesita n8n, con las cuentas ya hechas. A diferencia del resto de la API,
 * mira los espacios de todos los visitantes: cada resultado dice de cuál es.
 */
@Injectable()
export class ResumenesService {
  constructor(@InjectModel(Gasto.name) private readonly gastos: Model<Gasto>) {}

  /** Lo que lleva esos días o más sin moverse, por persona. */
  async pendientes(dias: number, espacio?: string): Promise<Pendientes[]> {
    const corte = restarDias(diaEnChile(new Date()), dias);
    const porRol = await Promise.all(
      ROLES.map(async (para) => {
        const grupos = await this.gastos.aggregate<{
          _id: Types.ObjectId;
          cantidad: number;
          total: number;
          gastos: Types.ObjectId[];
        }>([
          { $match: { $and: [delEspacio(espacio), LE_TOCA[para]] } },
          // Espera desde su último movimiento, no desde la fecha de la boleta
          { $set: { desde: { $last: '$historial.cuando' } } },
          {
            $set: {
              dia: {
                $dateToString: { date: '$desde', format: '%Y-%m-%d', timezone: 'America/Santiago' },
              },
            },
          },
          { $match: { dia: { $lte: corte } } },
          { $sort: { desde: 1, _id: 1 } },
          {
            $group: {
              _id: '$espacio',
              cantidad: { $sum: 1 },
              total: { $sum: '$total' },
              gastos: { $push: '$_id' },
            },
          },
        ]);
        return grupos.map(({ _id, cantidad, total, gastos }) => ({
          espacio: _id.toString(),
          para,
          cantidad,
          total,
          gastos: gastos.slice(0, MAXIMO_DE_GASTOS).map(String),
        }));
      }),
    );
    return porRol.flat();
  }

  /** Lo gastado en la última semana completa, por persona. */
  async semana(espacio?: string): Promise<Semana[]> {
    const { desde, hasta } = semanaAnterior(diaEnChile(new Date()));
    const deLaSemana = { fecha: { $gte: desde, $lte: hasta } };
    const porRol = await Promise.all(
      ROLES.map(async (para) => {
        const grupos = await this.gastos.aggregate<{
          _id: Types.ObjectId;
          cantidad: number;
          total: number;
          porRevisar: number;
          mayor: Categoria;
        }>([
          { $match: { $and: [delEspacio(espacio), CUENTAN, LE_INTERESA[para], deLaSemana] } },
          {
            $group: {
              _id: { espacio: '$espacio', categoria: '$categoria' },
              cantidad: { $sum: 1 },
              total: { $sum: '$total' },
              porRevisar: { $sum: { $cond: [{ $eq: ['$estado', 'enviado'] }, '$total', 0] } },
            },
          },
          { $sort: { total: -1, _id: 1 } },
          {
            $group: {
              _id: '$_id.espacio',
              cantidad: { $sum: '$cantidad' },
              total: { $sum: '$total' },
              porRevisar: { $sum: '$porRevisar' },
              mayor: { $first: '$_id.categoria' },
            },
          },
        ]);
        return grupos.map(({ _id, mayor, ...sumas }) => ({
          espacio: _id.toString(),
          para,
          desde,
          hasta,
          ...sumas,
          mayor: NOMBRE_CATEGORIA[mayor],
        }));
      }),
    );
    return porRol.flat();
  }
}

const delEspacio = (espacio?: string) => (espacio ? { espacio: new Types.ObjectId(espacio) } : {});
