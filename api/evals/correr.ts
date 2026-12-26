import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Lector } from '../src/boletas/lector';
import { LectorDeMentira } from '../src/boletas/lector-de-mentira';
import { LectorGroq } from '../src/boletas/lector-groq';
import { IAOcupada } from '../src/ia/ia-ocupada';

import type { Traductor } from '../src/reportes/traductor';
import { TraductorDeMentira } from '../src/reportes/traductor-de-mentira';
import { TraductorGroq } from '../src/reportes/traductor-groq';
import { BOLETAS, HOY, PREGUNTAS } from './casos';
import { informe, type Respuestas } from './informe';

// npm run evals              con la IA de mentira, para probar que esto funciona
// npm run evals -- --groq    con la IA de verdad: gasta 12 y 16 de los 100 pedidos diarios de cada modelo
// npm run evals -- --repetir 03 hoteles   le vuelve a preguntar a la IA solo los casos que contengan esos textos
// npm run evals -- --revisar vuelve a corregir las últimas respuestas guardadas, sin usar la IA

const CARPETA = join(__dirname, 'resultados');
const GUARDADAS = join(CARPETA, 'respuestas.json');
const [modo = '', ...cuales] = process.argv.slice(2);
const conIA = modo === '--groq' || modo === '--repetir';
if (!['', '--groq', '--repetir', '--revisar'].includes(modo))
  throw new Error(`No existe la opción ${modo}`);

const esperar = (segundos: number) =>
  new Promise((listo) => setTimeout(listo, conIA ? segundos * 1000 : 0));

/** El límite de Groq es por minuto: se pregunta con calma y, si igual se pasa, se espera un minuto. */
async function pedir<T>(nombre: string, pedido: () => Promise<T>) {
  for (let intento = 1; ; intento++) {
    const inicio = Date.now();
    try {
      const respuesta = await pedido();
      console.log(`${nombre} (${Date.now() - inicio} ms)`);
      return { respuesta };
    } catch (error) {
      console.log(`${nombre}: ${String(error)}`);
      if (!(error instanceof IAOcupada) || intento === 3) return { error: String(error) };
      await esperar(61);
    }
  }
}

const leerGuardadas = () => JSON.parse(readFileSync(GUARDADAS, 'utf8')) as Respuestas;
const elegido = (nombre: string) =>
  modo !== '--repetir' || cuales.some((texto) => nombre.includes(texto));

async function preguntarTodo(lector: Lector, traductor: Traductor): Promise<Respuestas> {
  const respuestas: Respuestas = { cuando: new Date().toISOString(), boletas: {}, preguntas: {} };
  // Lo repetido va aparte: el primer resultado no se borra
  const todas = modo === '--repetir' ? { ...leerGuardadas(), repetidas: respuestas } : respuestas;
  // Se guarda después de cada una: si algo se corta, lo gastado no se pierde
  const guardar = () => {
    if (!conIA) return;
    mkdirSync(CARPETA, { recursive: true });
    writeFileSync(GUARDADAS, `${JSON.stringify(todas, null, 2)}\n`);
  };
  // Son dos modelos, cada uno con su límite: pueden ir a la vez
  await Promise.all([
    (async () => {
      for (const { foto } of BOLETAS.filter((caso) => elegido(caso.foto))) {
        const datos = readFileSync(join(__dirname, 'boletas', `${foto}.jpg`));
        const leer = () => lector.leer({ datos, tipo: 'image/jpeg' });
        respuestas.boletas[foto] = await pedir(foto, leer);
        guardar();
        await esperar(24);
      }
    })(),
    (async () => {
      for (const { pregunta } of PREGUNTAS.filter((caso) => elegido(caso.pregunta))) {
        const traducir = () => traductor.traducir(pregunta, HOY);
        respuestas.preguntas[pregunta] = await pedir(pregunta, traducir);
        guardar();
        await esperar(12);
      }
    })(),
  ]);
  return todas;
}

/** Con la IA de mentira todo sale mal salvo lo obvio: solo sirve para ver que el camino funciona. */
async function obtener(): Promise<Respuestas> {
  if (modo === '--revisar') return leerGuardadas();
  if (modo === '') return preguntarTodo(new LectorDeMentira(), new TraductorDeMentira());
  const clave = process.env.GROQ_API_KEY;
  if (!clave) throw new Error('Falta GROQ_API_KEY en api/.env');
  return preguntarTodo(new LectorGroq(clave), new TraductorGroq(clave));
}

async function correr() {
  const texto = informe(await obtener());
  if (modo) writeFileSync(join(CARPETA, 'README.md'), texto);
  console.log(`\n${texto}`);
}

void correr();
