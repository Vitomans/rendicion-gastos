import { finDeMes, restarMeses } from '../gastos/fechas';
import type { Rol } from '../sesion/usuario';
import { type Consulta, TODO } from './consulta';

/** Preguntas de ejemplo con su consulta ya escrita: no usan la IA ni gastan cuota. */
interface Sugerida {
  id: string;
  texto: Record<Rol, string>;
  consulta: (mes: string, rol: Rol) => Consulta;
}

const durante = (desde: string, hasta = desde) => ({
  desde: `${desde}-01`,
  hasta: finDeMes(hasta),
});

export const SUGERIDAS: Sugerida[] = [
  {
    id: 'transporte',
    texto: {
      trabajador: '¿Cuánto he gastado en transporte este mes?',
      jefe: '¿Cuánto gastamos en transporte este mes?',
    },
    consulta: (mes) => ({ ...TODO, categoria: 'transporte', ...durante(mes) }),
  },
  {
    id: 'categorias',
    texto: {
      trabajador: '¿En qué he gastado más en los últimos 3 meses?',
      jefe: '¿En qué gastamos más en los últimos 3 meses?',
    },
    consulta: (mes) => ({
      ...TODO,
      agrupar: 'categoria',
      ...durante(restarMeses(mes, 2), mes),
    }),
  },
  {
    id: 'comparar',
    texto: {
      trabajador: '¿Cuántos gastos tengo por revisar?',
      jefe: '¿Quién tiene más gastos por revisar?',
    },
    consulta: (_mes, rol) => ({
      ...TODO,
      medida: 'cantidad',
      estado: 'enviado',
      agrupar: rol === 'jefe' ? 'persona' : null,
    }),
  },
  {
    id: 'mayor',
    texto: {
      trabajador: '¿Cuál fue mi gasto más caro del mes pasado?',
      jefe: '¿Cuál fue el gasto más caro del mes pasado?',
    },
    consulta: (mes) => ({ ...TODO, medida: 'mayor', ...durante(restarMeses(mes, 1)) }),
  },
];
