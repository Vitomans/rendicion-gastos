import { EJEMPLOS, lecturaDeEjemplo } from './ejemplos';
import { interpretar } from './interpretar';

const HOY = '2026-12-24';
const BOLETA = {
  tipo: 'boleta',
  proveedor: ' Servicentro El Roble ',
  rut: '77.654.321-7',
  numero: '190233',
  fecha: '2026-12-23',
  total: 40_500,
  efectivo: null,
  vuelto: null,
  iva: 6_466,
  categoria: 'combustible',
};
const leer = (cambios: object) => interpretar({ ...BOLETA, ...cambios }, HOY)!;

describe('interpretar', () => {
  it('ordena los datos y no tiene dudas si todo calza', () => {
    expect(interpretar(BOLETA, HOY)).toEqual({
      datos: {
        tipo: 'boleta',
        proveedor: 'Servicentro El Roble',
        rut: '77654321-7',
        numero: '190233',
        fecha: '2026-12-23',
        total: 40_500,
        iva: 6_466,
        categoria: 'combustible',
      },
      dudas: {},
    });
  });

  it('si la IA tomó el efectivo como total, lo corrige y lo avisa', () => {
    const { datos, dudas } = leer({ total: 50_000, efectivo: 50_000, vuelto: 9_500 });
    expect(datos.total).toBe(40_500);
    expect(dudas.total).toContain('efectivo menos el vuelto');
  });

  it('si el total no se ve, lo calcula con el efectivo y el vuelto', () => {
    expect(leer({ total: null, efectivo: 50_000, vuelto: 9_500 }).datos.total).toBe(40_500);
  });

  it('si el total no calza con el vuelto, no elige: pide revisar', () => {
    const { datos, dudas } = leer({ total: 41_500, efectivo: 50_000, vuelto: 9_500 });
    expect(datos.total).toBe(41_500);
    expect(dudas.total).toContain('$40.500');
  });

  it('perdona el redondeo del pago en efectivo', () => {
    expect(leer({ total: 40_503, efectivo: 50_000, vuelto: 9_500 })).toMatchObject({
      datos: { total: 40_503 },
      dudas: {},
    });
  });

  it.each([
    ['$ 40.500', 40_500],
    ['40500', 40_500],
    ['40,5', null],
    [40.5, null],
    [-100, null],
    [0, null],
  ])('un total de %p se lee como %p', (total, esperado) => {
    expect(leer({ total }).datos.total).toBe(esperado);
  });

  it('un dato malo queda vacío y no bota los demás', () => {
    const { datos, dudas } = leer({ fecha: '31-31-2026', categoria: 'viajes', rut: 'no se ve' });
    expect(datos).toMatchObject({ fecha: null, categoria: null, rut: null, total: 40_500 });
    expect(Object.keys(dudas).sort()).toEqual(['categoria', 'fecha']);
  });

  it('a una factura le pide además RUT, número e IVA', () => {
    const { dudas } = leer({ tipo: 'factura', rut: null, numero: null, iva: null });
    expect(Object.keys(dudas).sort()).toEqual(['iva', 'numero', 'rut']);
  });

  it('duda de un RUT mal leído, un IVA que no calza y una fecha futura', () => {
    const { dudas } = leer({ rut: '77.654.321-1', iva: 9_999, fecha: '2027-01-02' });
    expect(Object.keys(dudas).sort()).toEqual(['fecha', 'iva', 'rut']);
  });

  it.each([[null], ['hola'], [{}], [{ ...BOLETA, proveedor: null, total: null }]])(
    'no hay lectura si no parece una boleta: %p',
    (cruda) => {
      expect(interpretar(cruda, HOY)).toBeNull();
    },
  );
});

describe('boletas de ejemplo', () => {
  it.each(EJEMPLOS)('"%s" se puede leer, con la fecha de ayer o sin fecha', (ejemplo) => {
    const lectura = interpretar(lecturaDeEjemplo(ejemplo, HOY), HOY)!;
    expect(lectura.datos.total).toBeGreaterThan(0);
    expect(lectura.datos.fecha).toBe(ejemplo === 'almuerzo' ? null : '2026-12-23');
    expect(Object.keys(lectura.dudas)).toEqual(ejemplo === 'almuerzo' ? ['fecha'] : []);
  });
});
