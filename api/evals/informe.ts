import { interpretar } from '../src/boletas/interpretar';
import type { Consulta } from '../src/reportes/consulta';
import { BOLETAS, HOY, PREGUNTAS } from './casos';
import { type Campo, CAMPOS, evaluarBoleta, evaluarPregunta } from './evaluar';

type Resultado<T> = { respuesta: T; error?: undefined } | { respuesta?: undefined; error: string };

/** Lo que respondió la IA, sin corregir. */
export interface Respuestas {
  cuando: string;
  boletas: Record<string, Resultado<unknown>>;
  preguntas: Record<string, Resultado<Consulta | null>>;
  /** Los casos que se volvieron a preguntar después de una corrección */
  repetidas?: Respuestas;
}

const escrito = (valor: string | number | null) => (valor === null ? 'vacío' : `"${valor}"`);

/** Solo las condiciones que tienen algo: lo demás es ruido al leer. */
const enCorto = (consulta: Consulta | null) =>
  consulta
    ? Object.entries(consulta)
        .filter(([, valor]) => valor !== null)
        .map(([campo, valor]) => `${campo}: ${valor}`)
        .join(', ')
    : 'no se responde';

function corregir(
  { boletas, preguntas }: Respuestas,
  casosBoletas = BOLETAS,
  casosPreguntas = PREGUNTAS,
) {
  const cuenta = { bien: 0, avisado: 0, callado: 0 };
  const callados: Partial<Record<Campo, number>> = {};
  let perfectas = 0;

  const filasBoletas = casosBoletas.map(({ foto, dificultad, espera }) => {
    const resultado = boletas[foto];
    if (!resultado || resultado.error !== undefined) {
      return `| ${foto} | ${dificultad} | ⚠️ Sin respuesta | ${resultado?.error ?? ''} |`;
    }
    const lectura = interpretar(resultado.respuesta, HOY);
    const notas = evaluarBoleta(espera, lectura);
    const fallas: string[] = [];
    for (const campo of CAMPOS) {
      const nota = notas[campo];
      // Una foto que no es boleta no tiene datos que contar
      if (espera) cuenta[nota]++;
      if (espera && nota === 'callado') callados[campo] = (callados[campo] ?? 0) + 1;
      if (nota === 'bien') continue;
      const leido = escrito(lectura?.datos[campo] ?? null);
      const correcto = escrito(espera?.[campo] ?? null);
      const aviso = nota === 'avisado' ? ' (la página lo avisa)' : '';
      fallas.push(`${campo}: leyó ${leido} y era ${correcto}${aviso}`);
    }
    if (!fallas.length) perfectas++;
    return `| ${foto} | ${dificultad} | ${fallas.length ? '❌' : '✅'} | ${fallas.join('<br>')} |`;
  });

  let acertadas = 0;
  const filasPreguntas = casosPreguntas.map(({ pregunta, espera }) => {
    const resultado = preguntas[pregunta];
    if (!resultado || resultado.error !== undefined) {
      return `| ${pregunta} | ⚠️ Sin respuesta | ${resultado?.error ?? ''} |`;
    }
    const bien = evaluarPregunta(espera, resultado.respuesta);
    if (bien) acertadas++;
    const correcta = bien ? '' : `<br>Se esperaba: ${espera.map(enCorto).join(' / ')}`;
    return `| ${pregunta} | ${bien ? '✅' : '❌'} | ${enCorto(resultado.respuesta)}${correcta} |`;
  });

  return { cuenta, callados, perfectas, filasBoletas, acertadas, filasPreguntas };
}

const TABLA_BOLETAS = '| Foto | Dificultad | | Qué falló |\n|---|---|---|---|';
const TABLA_PREGUNTAS = '| Pregunta | | Lo que entendió |\n|---|---|---|';

const dia = (cuando: string) =>
  new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'America/Santiago' }).format(
    new Date(cuando),
  );

function seccionRepetidas(repetidas: Respuestas): string {
  const { filasBoletas, filasPreguntas } = corregir(
    repetidas,
    BOLETAS.filter(({ foto }) => foto in repetidas.boletas),
    PREGUNTAS.filter(({ pregunta }) => pregunta in repetidas.preguntas),
  );
  return `## Después de corregir

El ${dia(repetidas.cuando)} se corrigieron las instrucciones y se repitieron solo estos casos, para no gastar la cuota gratis. No cambian los números de arriba.

${TABLA_BOLETAS}
${filasBoletas.join('\n')}

${TABLA_PREGUNTAS}
${filasPreguntas.join('\n')}

`;
}

/** Corrige las respuestas y arma el informe en Markdown. */
export function informe(respuestas: Respuestas): string {
  const { cuenta, callados, perfectas, filasBoletas, acertadas, filasPreguntas } =
    corregir(respuestas);
  const { cuando, repetidas } = respuestas;
  const datos = cuenta.bien + cuenta.avisado + cuenta.callado;
  const porCampo = Object.entries(callados).map(([campo, veces]) => `${campo} (${veces})`);
  return `# Cuánto acierta la IA

Medido el ${dia(cuando)} con la IA de verdad. Las fotos y las preguntas son inventadas, y están elegidas para ser difíciles.

| | Resultado |
|---|---|
| Datos bien leídos | **${cuenta.bien} de ${datos}** |
| Datos malos o vacíos que la página avisa | ${cuenta.avisado} |
| Datos malos sin aviso | ${cuenta.callado}${porCampo.length ? `: ${porCampo.join(', ')}` : ''} |
| Boletas con todo bien | **${perfectas} de ${BOLETAS.length}** |
| Preguntas bien entendidas | **${acertadas} de ${PREGUNTAS.length}** |

${repetidas ? seccionRepetidas(repetidas) : ''}## Boletas

Se revisa lo que queda en el formulario: lo que leyó la IA después de pasar por \`interpretar()\`.

${TABLA_BOLETAS}
${filasBoletas.join('\n')}

## Preguntas

Se revisa la consulta en que la IA convirtió cada pregunta. La suma no se mide aquí: la hace MongoDB.

${TABLA_PREGUNTAS}
${filasPreguntas.join('\n')}
`;
}
