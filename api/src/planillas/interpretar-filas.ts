import type { SheetData } from 'read-excel-file/universal';
import { type DatosGasto, esquemaGasto } from '../gastos/datos-gasto';
import { CATEGORIAS } from '../gastos/gasto.schema';
import { simplificar } from '../gastos/textos';
import { PlanillaInvalida } from './abrir-planilla';
import { COLUMNAS, NOMBRE_CATEGORIA } from './columnas';

type Celda = SheetData[number][number] | undefined;
type Campo = keyof DatosGasto;

export interface FilaLeida {
  /** El número de fila que se ve en Excel */
  fila: number;
  /** Lo que dice la planilla, para mostrarlo aunque esté malo */
  escrito: Record<Campo, string>;
  /** Es null si la fila tiene errores */
  datos: DatosGasto | null;
  errores: string[];
}

export const FILAS_MAXIMAS = 200;

/** Convierte las celdas en gastos. Cada fila se revisa por separado, con las reglas del formulario. */
export function interpretarFilas(celdas: SheetData): FilaLeida[] {
  // Los títulos pueden no estar en la primera fila: muchas planillas parten con el nombre de la empresa
  const inicio = celdas.findIndex((fila) => {
    const titulos = fila.map(comoTitulo);
    return titulos.includes('proveedor') && titulos.includes('total');
  });
  if (inicio === -1) {
    throw new PlanillaInvalida('No encontramos los títulos de las columnas. Usa la plantilla.');
  }
  const titulos = celdas[inicio].map(comoTitulo);
  const lugar = new Map(
    COLUMNAS.map(({ campo, titulo }) => [campo, titulos.indexOf(simplificar(titulo))]),
  );
  const faltan = COLUMNAS.filter((c) => c.obligatoria && lugar.get(c.campo) === -1);
  if (faltan.length) {
    throw new PlanillaInvalida(`Faltan columnas: ${faltan.map((c) => c.titulo).join(', ')}.`);
  }

  const filas = celdas
    .map((fila, i) => ({ fila: i + 1, celda: (campo: Campo): Celda => fila[lugar.get(campo)!] }))
    .slice(inicio + 1)
    // Una fila en blanco se salta
    .filter(({ celda }) => COLUMNAS.some(({ campo }) => comoTexto(celda(campo)) !== ''));
  if (!filas.length) throw new PlanillaInvalida('La planilla no tiene gastos.');
  if (filas.length > FILAS_MAXIMAS) {
    throw new PlanillaInvalida(`La planilla tiene más de ${FILAS_MAXIMAS} gastos. Divídela.`);
  }
  return filas.map(({ fila, celda }) => interpretarFila(fila, celda));
}

function interpretarFila(fila: number, celda: (campo: Campo) => Celda): FilaLeida {
  const texto = (campo: Campo) => comoTexto(celda(campo));
  const resultado = esquemaGasto.safeParse({
    tipo: simplificar(texto('tipo')),
    proveedor: texto('proveedor'),
    rut: texto('rut') || null,
    numero: texto('numero') || null,
    fecha: comoFecha(celda('fecha')),
    total: comoMonto(celda('total')),
    iva: comoMonto(celda('iva')),
    categoria: CATEGORIAS.find(
      (c) => simplificar(NOMBRE_CATEGORIA[c]) === simplificar(texto('categoria')),
    ),
  });
  const escrito = Object.fromEntries(
    COLUMNAS.map(({ campo }) => [campo, texto(campo)]),
  ) as FilaLeida['escrito'];
  if (resultado.success) return { fila, escrito, datos: resultado.data, errores: [] };

  const errores = resultado.error.issues.map(({ path, message }) => {
    const columna = COLUMNAS.find(({ campo }) => campo === path[0]);
    return columna ? `${columna.titulo}: ${message}` : message;
  });
  return { fila, escrito, datos: null, errores };
}

const comoTitulo = (celda: Celda) => simplificar(comoTexto(celda));

function comoTexto(celda: Celda): string {
  if (celda === null || celda === undefined) return '';
  // Excel guarda las fechas sin zona horaria, y la librería las entrega en UTC
  if (celda instanceof Date) return celda.toISOString().slice(0, 10);
  return String(celda).trim();
}

/** Acepta una fecha de Excel, "24-12-2026", "24/12/2026" y "2026-12-24". */
function comoFecha(celda: Celda): string {
  const texto = comoTexto(celda);
  const partes = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(texto);
  if (!partes) return texto;
  const [, dia, mes, ano] = partes;
  return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
}

/** Acepta un número y "$ 12.500". Lo que no se entiende pasa igual, para que el esquema lo rechace. */
function comoMonto(celda: Celda): Celda {
  const texto = comoTexto(celda);
  if (texto === '') return null;
  if (typeof celda === 'number') return celda;
  const limpio = texto.replace(/^\$\s*/, '');
  return /^(\d+|\d{1,3}(\.\d{3})+)$/.test(limpio) ? Number(limpio.replaceAll('.', '')) : celda;
}
