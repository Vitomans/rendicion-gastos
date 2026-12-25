import { enPesos } from '../gastos/reglas';
import type { NuevoAviso } from './datos-aviso';
import type { Pendientes, Semana } from './resumenes.service';

export const DIAS_DE_ESPERA = 3;

const gastos = (cantidad: number) => (cantidad === 1 ? '1 gasto' : `${cantidad} gastos`);
const dia = (fecha: string) =>
  new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(fecha),
  );

/**
 * n8n corre una vez al día y un visitante mira la demo unos minutos: sin estos ejemplos no vería
 * ningún aviso. Los textos de verdad están en los flujos, en la carpeta n8n.
 */
export const ejemploDePendientes = (p: Pendientes): NuevoAviso => ({
  espacio: p.espacio,
  para: p.para,
  tipo: 'pendientes',
  titulo: p.para === 'jefe' ? 'Hay gastos esperando tu revisión' : 'Tienes gastos por terminar',
  texto: `${gastos(p.cantidad)} por ${enPesos(p.total)}, sin cambios hace ${DIAS_DE_ESPERA} días o más.`,
  gastos: p.gastos,
});

export const ejemploDeSemana = (s: Semana): NuevoAviso => ({
  espacio: s.espacio,
  para: s.para,
  tipo: 'semana',
  titulo: 'Resumen de la semana',
  texto: `Del ${dia(s.desde)} al ${dia(s.hasta)}: ${enPesos(s.total)} en ${gastos(s.cantidad)}. Lo más alto fue ${s.mayor}. Por revisar: ${enPesos(s.porRevisar)}.`,
  gastos: [],
});
