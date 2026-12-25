import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { QueryFilter } from 'mongoose';
import { z } from 'zod';
import { diaEnChile } from '../gastos/fechas';
import type { Gasto } from '../gastos/gasto.schema';
import { enPesos } from '../gastos/reglas';
import { CuotasService } from '../ia/cuotas.service';
import { IAOcupada } from '../ia/ia-ocupada';
import type { Usuario } from '../sesion/usuario';
import { CalculosService, CUENTAN, type SumaDeGrupo } from './calculos.service';
import type { Consulta, Grupo, Medida } from './consulta';
import { SUGERIDAS } from './sugeridas';
import { Traductor } from './traductor';

export interface Respuesta {
  /** La respuesta en una frase, armada por el código. Es null si hubo un problema. */
  texto: string | null;
  /** Lo que se buscó: así la persona nota si se entendió otra cosa */
  consulta: Consulta | null;
  /** Para comparar, de mayor a menor. "valor" es lo que se preguntó: pesos o cantidad. */
  grupos: { nombre: string; valor: number }[];
  /** El gasto del que habla la respuesta, para poder abrirlo */
  gasto: string | null;
  problema: string | null;
}

const conProblema = (problema: string, consulta: Consulta | null = null): Respuesta => ({
  texto: null,
  consulta,
  grupos: [],
  gasto: null,
  problema,
});

const NO_ENTENDIDA =
  'Solo puedo buscar y sumar gastos. Prueba con "¿cuánto gastamos en alojamiento el mes pasado?".';

@Injectable()
export class PreguntasService {
  private readonly registro = new Logger(PreguntasService.name);

  constructor(
    private readonly calculos: CalculosService,
    private readonly cuotas: CuotasService,
    private readonly traductor: Traductor,
  ) {}

  sugeridas({ rol }: Usuario) {
    return SUGERIDAS.map(({ id, texto }) => ({ id, texto: texto[rol] }));
  }

  responderSugerida(usuario: Usuario, id: string): Promise<Respuesta> {
    const sugerida = SUGERIDAS.find((s) => s.id === id);
    if (!sugerida) throw new NotFoundException('Esa pregunta no existe.');
    return this.calcular(
      usuario,
      sugerida.consulta(diaEnChile(new Date()).slice(0, 7), usuario.rol),
    );
  }

  /** La IA solo traduce la pregunta. Los números salen siempre de calcular(). */
  async responder(usuario: Usuario, pregunta: string): Promise<Respuesta> {
    const sinCupo = await this.cuotas.apartar(usuario, 'pregunta');
    if (sinCupo) return conProblema(sinCupo);
    let consulta: Consulta | null;
    try {
      consulta = await this.traductor.traducir(pregunta, diaEnChile(new Date()));
    } catch (error) {
      this.registro.warn(`No se pudo entender una pregunta: ${String(error)}`);
      if (error instanceof IAOcupada) {
        await this.cuotas.devolver(usuario, 'pregunta');
        return conProblema('La IA está ocupada. Prueba de nuevo en un minuto.');
      }
      return conProblema('La IA no pudo entender la pregunta. Prueba con otras palabras.');
    }
    if (!consulta || !fechasValidas(consulta)) return conProblema(NO_ENTENDIDA);
    return this.calcular(usuario, consulta);
  }

  /** Para un asistente conectado por MCP: la consulta ya viene hecha y no se usa la IA de Cuadra. */
  async consultar(usuario: Usuario, consulta: Consulta): Promise<Respuesta> {
    if (!fechasValidas(consulta)) {
      return conProblema('Revisa las fechas: van como AAAA-MM-DD, y "desde" antes que "hasta".');
    }
    return this.calcular(usuario, consulta);
  }

  private async calcular(usuario: Usuario, consulta: Consulta): Promise<Respuesta> {
    const { medida, categoria, estado, desde, hasta, montoMinimo, montoMaximo, agrupar } = consulta;
    const condiciones: QueryFilter<Gasto>[] = [estado ? { estado } : CUENTAN];
    if (categoria) condiciones.push({ categoria });
    if (desde) condiciones.push({ fecha: { $gte: desde } });
    if (hasta) condiciones.push({ fecha: { $lte: hasta } });
    if (montoMinimo !== null) condiciones.push({ total: { $gte: montoMinimo } });
    if (montoMaximo !== null) condiciones.push({ total: { $lte: montoMaximo } });

    for (const [campo, texto] of [
      ['autor.nombre', consulta.persona],
      ['proveedor', consulta.proveedor],
    ] as const) {
      if (!texto) continue;
      const nombres = await this.calculos.parecidos(usuario, campo, texto);
      // Si no se avisara, "Pedro" se respondería como si no hubiera gastado nada
      if (!nombres.length) {
        return conProblema(`No encontramos "${texto}" entre los gastos que puedes ver.`, consulta);
      }
      condiciones.push({ [campo]: { $in: nombres } });
    }
    const filtro = { $and: condiciones };
    const base = { consulta, grupos: [], gasto: null, problema: null };

    if (medida === 'mayor') {
      const gasto = await this.calculos.masCaro(usuario, filtro);
      if (!gasto) return { ...base, texto: 'No hay gastos con esas condiciones.' };
      const quien = usuario.rol === 'jefe' ? `, de ${gasto.autor.nombre}` : '';
      const texto = `El más caro es ${gasto.proveedor}${quien}: ${enPesos(gasto.total)}.`;
      return { ...base, texto, gasto: gasto._id.toString() };
    }

    const suma = await this.calculos.sumar(usuario, filtro);
    if (!suma.cantidad) return { ...base, texto: 'No hay gastos con esas condiciones.' };
    const texto = enPalabras(medida, suma);
    if (!agrupar) return { ...base, texto };

    const grupos = ordenar(await this.calculos.sumarPor(usuario, filtro, agrupar), medida, agrupar);
    return { ...base, texto, grupos };
  }
}

const valorDe = (medida: Medida, { total, cantidad }: Pick<SumaDeGrupo, 'total' | 'cantidad'>) =>
  medida === 'cantidad' ? cantidad : medida === 'promedio' ? Math.round(total / cantidad) : total;

function enPalabras(medida: Medida, suma: Pick<SumaDeGrupo, 'total' | 'cantidad'>): string {
  const gastos = suma.cantidad === 1 ? '1 gasto' : `${suma.cantidad} gastos`;
  if (medida === 'cantidad') return `${gastos}.`;
  if (medida === 'promedio') {
    return `En promedio, ${enPesos(valorDe(medida, suma))} por gasto (${gastos}).`;
  }
  return `${enPesos(suma.total)} en ${gastos}.`;
}

function ordenar(sumas: SumaDeGrupo[], medida: Medida, grupo: Grupo): Respuesta['grupos'] {
  const grupos = sumas.map((suma) => ({ nombre: suma.nombre, valor: valorDe(medida, suma) }));
  // Los meses se leen en orden; lo demás, de mayor a menor
  return grupos.sort((a, b) =>
    grupo === 'mes' ? a.nombre.localeCompare(b.nombre) : b.valor - a.valor,
  );
}

/** La IA podría escribir "2026-02-31" o un período al revés: eso no se busca. */
function fechasValidas({ desde, hasta }: Consulta): boolean {
  const esFecha = (texto: string | null) => texto === null || z.iso.date().safeParse(texto).success;
  return esFecha(desde) && esFecha(hasta) && (!desde || !hasta || desde <= hasta);
}
