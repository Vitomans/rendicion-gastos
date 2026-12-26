import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { Entorno } from '../config/entorno';
import { diaEnChile } from '../gastos/fechas';
import type { Usuario } from '../sesion/usuario';
import { Cuota } from './cuota.schema';

/** Las dos cosas que gastan IA. Usan modelos distintos, por eso cada una tiene su cuota. */
export type Uso = 'lectura' | 'pregunta';

export const USOS_POR_VISITANTE: Record<Uso, number> = { lectura: 5, pregunta: 10 };

const SIN_CUPO: Record<Uso, { visitante: string; dia: string }> = {
  lectura: {
    visitante: `Ya usaste tus ${USOS_POR_VISITANTE.lectura} lecturas con IA. Completa este a mano o prueba con una boleta de ejemplo.`,
    dia: 'La IA ya leyó todas las boletas de hoy. Completa los datos a mano o prueba con una boleta de ejemplo.',
  },
  pregunta: {
    visitante: `Ya usaste tus ${USOS_POR_VISITANTE.pregunta} preguntas con IA. Las sugeridas siguen funcionando.`,
    dia: 'La IA ya respondió todas las preguntas de hoy. Las sugeridas siguen funcionando.',
  },
};

const UN_DIA = 24 * 60 * 60 * 1000;

/** La IA gratis tiene un límite diario: aquí se reparte entre todos los visitantes. */
@Injectable()
export class CuotasService {
  private readonly porDia: Record<Uso, number>;
  private readonly entradas: number;

  constructor(
    @InjectModel(Cuota.name) private readonly cuotas: Model<Cuota>,
    config: ConfigService<Entorno, true>,
  ) {
    this.porDia = {
      lectura: config.get('LECTURAS_POR_DIA', { infer: true }),
      pregunta: config.get('PREGUNTAS_POR_DIA', { infer: true }),
    };
    this.entradas = config.get('ENTRADAS_POR_VISITANTE', { infer: true });
  }

  /**
   * Cuenta una entrada desde esta conexión. Devuelve false si ya usó todas las de estas 24 horas.
   * Cada entrada trae sus propios usos de la IA: sin este tope, bastaría salir y volver a entrar.
   */
  contarEntrada(ip: string): Promise<boolean> {
    return this.sumar(`entrada:${ip}`, this.entradas, new Date(Date.now() + UN_DIA));
  }

  /** Aparta un uso de la IA. Devuelve por qué no se pudo, o null si quedó apartada. */
  async apartar(usuario: Usuario, uso: Uso): Promise<string | null> {
    const { delVisitante, delDia } = this.contadores(usuario, uso);
    if (!(await this.sumar(delVisitante, USOS_POR_VISITANTE[uso], usuario.venceEn))) {
      return SIN_CUPO[uso].visitante;
    }
    if (!(await this.sumar(delDia, this.porDia[uso], new Date(Date.now() + 2 * UN_DIA)))) {
      await this.restar(delVisitante);
      return SIN_CUPO[uso].dia;
    }
    return null;
  }

  /** Devuelve un uso que no se llegó a hacer. */
  async devolver(usuario: Pick<Usuario, 'espacio'>, uso: Uso): Promise<void> {
    await Promise.all(Object.values(this.contadores(usuario, uso)).map((id) => this.restar(id)));
  }

  private contadores({ espacio }: Pick<Usuario, 'espacio'>, uso: Uso) {
    return {
      delVisitante: `visitante:${uso}:${espacio}`,
      delDia: `dia:${uso}:${diaEnChile(new Date())}`,
    };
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
