import { Injectable } from '@nestjs/common';
import { diaEnChile, restarMeses } from '../gastos/fechas';
import { delMes } from '../gastos/gastos.service';
import type { Usuario } from '../sesion/usuario';
import { CalculosService, CUENTAN } from './calculos.service';

/** Cuántos meses se comparan, con el actual incluido */
const MESES = 6;

@Injectable()
export class ReportesService {
  constructor(private readonly calculos: CalculosService) {}

  async delMes(usuario: Usuario, mesPedido?: string) {
    const actual = diaEnChile(new Date()).slice(0, 7);
    const mes = mesPedido ?? actual;
    const filtro = { $and: [CUENTAN, delMes(mes)] };
    const primero = restarMeses(actual, MESES - 1);
    const desdeElPrimero = { $and: [CUENTAN, { fecha: { $gte: `${primero}-01` } }] };

    const [suma, estados, porCategoria, porPersona, sumasPorMes] = await Promise.all([
      this.calculos.sumar(usuario, filtro),
      this.calculos.sumarPor(usuario, filtro, 'estado'),
      this.calculos.sumarPor(usuario, filtro, 'categoria'),
      this.calculos.sumarPor(usuario, filtro, 'persona'),
      this.calculos.sumarPor(usuario, desdeElPrimero, 'mes'),
    ]);
    const delEstado = (nombre: string) =>
      estados.find((e) => e.nombre === nombre) ?? { nombre, total: 0, cantidad: 0 };

    return {
      mes,
      ...suma,
      aprobado: delEstado('aprobado').total,
      porRevisar: delEstado('enviado').total,
      porCategoria,
      porPersona,
      // MongoDB solo entrega los meses con gastos: los vacíos se agregan en 0
      porMes: Array.from({ length: MESES }, (_, i) => {
        const nombre = restarMeses(actual, MESES - 1 - i);
        return { nombre, total: sumasPorMes.find((m) => m.nombre === nombre)?.total ?? 0 };
      }),
    };
  }
}
