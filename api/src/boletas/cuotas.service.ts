import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { Entorno } from '../config/entorno';
import { diaEnChile } from '../gastos/fechas';
import type { Usuario } from '../sesion/usuario';
import { Cuota } from './cuota.schema';

export const LECTURAS_POR_VISITANTE = 5;
const DOS_DIAS = 48 * 60 * 60 * 1000;

/** La IA gratis tiene un límite diario: aquí se reparte entre todos los visitantes. */
@Injectable()
export class CuotasService {
  private readonly porDia: number;

  constructor(
    @InjectModel(Cuota.name) private readonly cuotas: Model<Cuota>,
    config: ConfigService<Entorno, true>,
  ) {
    this.porDia = config.get('LECTURAS_POR_DIA', { infer: true });
  }

  /** Aparta una lectura. Devuelve por qué no se pudo, o null si quedó apartada. */
  async apartar(usuario: Usuario): Promise<string | null> {
    const { delVisitante, delDia } = this.contadores(usuario);
    if (!(await this.sumar(delVisitante, LECTURAS_POR_VISITANTE, usuario.venceEn))) {
      return `Ya usaste tus ${LECTURAS_POR_VISITANTE} lecturas con IA. Completa este a mano o prueba con una boleta de ejemplo.`;
    }
    if (!(await this.sumar(delDia, this.porDia, new Date(Date.now() + DOS_DIAS)))) {
      await this.restar(delVisitante);
      return 'La IA ya leyó todas las boletas de hoy. Completa los datos a mano o prueba con una boleta de ejemplo.';
    }
    return null;
  }

  /** Devuelve una lectura que no se llegó a hacer. */
  async devolver(usuario: Usuario): Promise<void> {
    await Promise.all(Object.values(this.contadores(usuario)).map((id) => this.restar(id)));
  }

  private contadores({ espacio }: Usuario) {
    return { delVisitante: `visitante:${espacio}`, delDia: `dia:${diaEnChile(new Date())}` };
  }

  /**
   * Revisar el tope y sumar es un solo paso, para que dos pedidos a la vez no se lo salten.
   * Si el contador está lleno, MongoDB no lo encuentra, trata de crearlo y choca con el que ya existe.
   */
  private async sumar(id: string, tope: number, venceEn: Date): Promise<boolean> {
    const intentar = () =>
      this.cuotas.updateOne(
        { _id: id, usadas: { $lt: tope } },
        { $inc: { usadas: 1 }, $setOnInsert: { venceEn } },
        { upsert: true },
      );
    try {
      await intentar();
      return true;
    } catch (error) {
      if (!yaExiste(error)) throw error;
    }
    // También choca si dos pedidos crean el contador a la vez. El segundo intento lo aclara.
    try {
      await intentar();
      return true;
    } catch (error) {
      if (yaExiste(error)) return false;
      throw error;
    }
  }

  private async restar(id: string): Promise<void> {
    await this.cuotas.updateOne({ _id: id, usadas: { $gt: 0 } }, { $inc: { usadas: -1 } });
  }
}

const yaExiste = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 11000;
