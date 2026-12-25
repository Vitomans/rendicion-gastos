import writeXlsxFile, { type Cell } from 'write-excel-file/universal';
import type { DatosGasto } from '../gastos/datos-gasto';
import { restarDias } from '../gastos/fechas';
import type { Gasto } from '../gastos/gasto.schema';
import { COLUMNAS, NOMBRE_CATEGORIA, NOMBRE_ESTADO } from './columnas';

type Datos = Pick<Gasto, keyof DatosGasto>;

const PESOS = '#,##0';

const titulos = (textos: string[]): Cell[] =>
  textos.map((value) => ({
    value,
    fontWeight: 'bold',
    color: '#ffffff',
    backgroundColor: '#0f6b52',
  }));

/** Las fechas y los montos van como fecha y número de Excel, para poder ordenarlos y sumarlos. */
function celda(campo: keyof DatosGasto, datos: Datos): Cell {
  const valor = datos[campo];
  if (valor === null) return null;
  if (campo === 'fecha') return { value: new Date(datos.fecha), format: 'dd-mm-yyyy' };
  if (campo === 'categoria') return NOMBRE_CATEGORIA[datos.categoria];
  if (campo === 'tipo') return datos.tipo === 'boleta' ? 'Boleta' : 'Factura';
  // Un texto se guarda siempre como texto: un proveedor "=1+1" no se convierte en una fórmula
  return typeof valor === 'number' ? { value: valor, format: PESOS } : valor;
}

async function armar(filas: Cell[][], anchos: number[]): Promise<Buffer> {
  const archivo = await writeXlsxFile(filas, {
    sheet: 'Gastos',
    columns: anchos.map((width) => ({ width })),
    stickyRowsCount: 1,
  }).toArrayBuffer();
  return Buffer.from(archivo);
}

const TITULOS = COLUMNAS.map((c) => c.titulo);
const ANCHOS = COLUMNAS.map((c) => c.ancho);

export const plantilla = () => armar([titulos(TITULOS)], ANCHOS);

type GastoParaExportar = Datos & Pick<Gasto, 'autor' | 'estado'>;

export function exportar(gastos: GastoParaExportar[]): Promise<Buffer> {
  return armar(
    [
      titulos([...TITULOS, 'Persona', 'Estado']),
      ...gastos.map((gasto) => [
        ...COLUMNAS.map(({ campo }) => celda(campo, gasto)),
        gasto.autor.nombre,
        NOMBRE_ESTADO[gasto.estado],
      ]),
    ],
    [...ANCHOS, 20, 12],
  );
}

/** Una planilla para probar la importación: 4 gastos buenos, uno repetido y dos con errores. */
export function ejemplo(hoy: string): Promise<Buffer> {
  const boleta = (hace: number, proveedor: string, numero: string | null, resto: Cell[]) => [
    { value: new Date(restarDias(hoy, hace)), format: 'dd-mm-yyyy' },
    'Boleta',
    proveedor,
    null,
    numero,
    ...resto,
  ];
  const pesos = (value: number) => ({ value, format: PESOS });
  return armar(
    [
      titulos(TITULOS),
      boleta(6, 'Radiotaxi Los Aromos', '7781', ['Transporte', pesos(11_300)]),
      boleta(8, 'Cafetería Dos Puentes', '15402', ['Alimentación', pesos(9_800)]),
      [
        { value: new Date(restarDias(hoy, 10)), format: 'dd-mm-yyyy' },
        'Factura',
        'Librería Hoja Nueva',
        '44.444.444-4',
        '318',
        'Materiales',
        pesos(29_750),
        pesos(4_750),
      ],
      // Escritos a mano, como en muchas planillas: también se entienden
      boleta(11, 'Bencinera La Curva', '90311', ['combustible', '$ 32.000']),
      // Camila ya tiene este gasto
      boleta(1, 'Café La Esquina', '20418', ['Alimentación', pesos(6_450)]),
      // Dos con errores
      boleta(13, 'Hotel Bahía Azul', '552', ['Alojamiento', 'cuarenta mil']),
      ['31-02-2026', 'Boleta', 'Peaje Ruta Norte', null, null, 'Viajes', pesos(3_200)],
    ],
    ANCHOS,
  );
}
