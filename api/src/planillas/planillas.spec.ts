import { unzipSync, zipSync } from 'fflate';
import writeXlsxFile, { type Row } from 'write-excel-file/universal';
import { esquemaGasto } from '../gastos/datos-gasto';
import { abrirPlanilla } from './abrir-planilla';
import { ejemplo, exportar, plantilla } from './escribir-planilla';
import { interpretarFilas } from './interpretar-filas';

const TITULOS = ['Fecha', 'Tipo', 'Proveedor', 'RUT', 'Número', 'Categoría', 'Total', 'IVA'];
const BUENA = ['24-12-2026', 'Boleta', 'Kiosco', null, 77, 'Alimentación', 4500, null];

const planilla = async (...filas: Row[]) => Buffer.from(await writeXlsxFile(filas).toArrayBuffer());
const leer = async (archivo: Buffer) => interpretarFilas(await abrirPlanilla(archivo));
const leerFilas = async (...filas: Row[]) => leer(await planilla(TITULOS, ...filas));

describe('interpretarFilas', () => {
  it('convierte una fila en un gasto', async () => {
    const [fila] = await leerFilas(BUENA);
    expect(fila).toMatchObject({
      fila: 2,
      errores: [],
      datos: {
        fecha: '2026-12-24',
        tipo: 'boleta',
        proveedor: 'Kiosco',
        rut: null,
        numero: '77',
        categoria: 'alimentacion',
        total: 4500,
        iva: null,
      },
    });
  });

  it.each([
    ['una fecha de Excel', { value: new Date('2026-12-05'), format: 'dd-mm-yyyy' }],
    ['5/12/2026', '5/12/2026'],
    ['05-12-2026', '05-12-2026'],
    ['2026-12-05', '2026-12-05'],
  ])('entiende la fecha: %s', async (_nombre, fecha) => {
    const [{ datos }] = await leerFilas(BUENA.with(0, fecha as string));
    expect(datos?.fecha).toBe('2026-12-05');
  });

  it.each([
    ['$ 12.500', 12_500],
    ['12500', 12_500],
    ['12.5', null],
    ['12,500', null],
    ['doce mil', null],
    [12.5, null],
    [0, null],
    [null, null],
  ])('el total "%s" se lee como %s', async (total, esperado) => {
    const [{ datos, errores }] = await leerFilas(BUENA.with(6, total));
    expect(datos?.total ?? null).toBe(esperado);
    expect(errores).toHaveLength(esperado === null ? 1 : 0);
  });

  it('dice qué está mal en cada fila, y las buenas siguen sirviendo', async () => {
    const mala = ['31-02-2026', 'Boleta', '', null, null, 'Viajes', 'mucho', null];
    const [primera, segunda] = await leerFilas(mala, BUENA);
    expect(primera.datos).toBeNull();
    expect(primera.escrito.categoria).toBe('Viajes');
    expect(primera.errores.sort()).toEqual([
      'Categoría: elige una categoría',
      'Fecha: escribe una fecha válida',
      'Proveedor: escribe el proveedor',
      'Total: escribe un monto en pesos',
    ]);
    expect(segunda.errores).toEqual([]);
  });

  it('una factura pide lo mismo que en el formulario', async () => {
    const [{ errores }] = await leerFilas(BUENA.with(1, 'factura').with(4, null));
    expect(errores).toHaveLength(3);
  });

  it('acepta columnas en otro orden, otras de más, títulos más abajo y filas vacías', async () => {
    const filas = await leer(
      await planilla(
        ['Gastos de la empresa'],
        ['TOTAL', 'Comentario', 'proveedor', 'categoria', 'tipo', 'fecha'],
        [null],
        [1000, 'nada', 'Kiosco', 'otros', 'boleta', '2026-12-05'],
      ),
    );
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ fila: 4, datos: { proveedor: 'Kiosco', total: 1000 } });
  });

  it('explica por qué no sirve una planilla', async () => {
    await expect(leer(await planilla(['a', 'b'], [1, 2]))).rejects.toThrow('No encontramos');
    await expect(leer(await planilla(['Proveedor', 'Total', 'Tipo']))).rejects.toThrow(
      'Faltan columnas: Fecha, Categoría.',
    );
    await expect(leerFilas()).rejects.toThrow('no tiene gastos');
    await expect(leerFilas(...Array.from({ length: 201 }, () => BUENA))).rejects.toThrow('200');
  });
});

describe('abrirPlanilla', () => {
  /** Mete algo dentro de la hoja de una planilla normal, como haría alguien con malas intenciones. */
  async function trucada(extra: string) {
    const partes = unzipSync(await planilla(['Fecha']));
    const nombre = 'xl/worksheets/sheet1.xml';
    const hoja = new TextDecoder().decode(partes[nombre]);
    partes[nombre] = new TextEncoder().encode(hoja.replace('</sheetData>', `${extra}</sheetData>`));
    return { archivo: Buffer.from(zipSync(partes)), peso: partes[nombre].length };
  }

  it('rechaza lo que no es una planilla', async () => {
    await expect(abrirPlanilla(Buffer.from('hola'))).rejects.toThrow('No se pudo abrir');
    await expect(abrirPlanilla(Buffer.from(zipSync({})))).rejects.toThrow('No se pudo abrir');
  });

  it('rechaza un archivo chico que se infla al abrirlo', async () => {
    const { archivo } = await trucada(' '.repeat(20_000_000));
    expect(archivo.length).toBeLessThan(100_000);
    await expect(abrirPlanilla(archivo)).rejects.toThrow('demasiado grande');
  });

  it('tampoco sirve mentir sobre el tamaño', async () => {
    const { archivo, peso } = await trucada(' '.repeat(20_000_000));
    for (let i = 0; i < archivo.length - 4; i++) {
      if (archivo.readUInt32LE(i) === peso) archivo.writeUInt32LE(1000, i);
    }
    await expect(abrirPlanilla(archivo)).rejects.toThrow('No se pudo abrir');
  });

  it.each(['XFD1048576', 'A1048576', 'XFD2'])('rechaza una celda perdida en %s', async (celda) => {
    const fila = celda.replace(/\D/g, '');
    const { archivo } = await trucada(`<row r="${fila}"><c r="${celda}"><v>1</v></c></row>`);
    await expect(abrirPlanilla(archivo)).rejects.toThrow('demasiado grande');
  });
});

describe('las planillas que entrega la API', () => {
  it('la plantilla tiene las columnas y nada más', async () => {
    expect(await abrirPlanilla(await plantilla())).toEqual([TITULOS]);
  });

  it('la de ejemplo trae 5 gastos buenos y 2 con errores', async () => {
    const filas = await leer(await ejemplo('2026-12-25'));
    expect(filas.map((f) => f.datos !== null)).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it('lo que se descarga se puede volver a importar, y una fórmula queda como texto', async () => {
    const datos = esquemaGasto.parse({
      tipo: 'factura',
      proveedor: '=1+1',
      rut: '77777777-7',
      numero: '0012',
      fecha: '2026-12-20',
      total: 11_900,
      iva: 1900,
      categoria: 'materiales',
    });
    const archivo = await exportar([
      { ...datos, autor: { id: 'camila', nombre: 'Camila Soto' }, estado: 'enviado' },
    ]);
    const celdas = await abrirPlanilla(archivo);
    expect(celdas[1].slice(-2)).toEqual(['Camila Soto', 'Enviado']);
    expect(interpretarFilas(celdas)[0].datos).toEqual(datos);
  });
});
