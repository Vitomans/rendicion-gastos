import { finDeMes } from '../gastos/fechas';
import { type Consulta, TODO } from './consulta';
import { Traductor } from './traductor';

/** Entiende siempre lo mismo: el total de este mes. Sirve para programar y probar sin gastar cuota. */
export class TraductorDeMentira extends Traductor {
  async traducir(_pregunta: string, hoy: string): Promise<Consulta> {
    await new Promise((listo) => setTimeout(listo, 600));
    const mes = hoy.slice(0, 7);
    return { ...TODO, desde: `${mes}-01`, hasta: finDeMes(mes) };
  }
}
