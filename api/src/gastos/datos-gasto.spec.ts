import { esquemaGasto } from './datos-gasto';

const boleta = {
  tipo: 'boleta',
  proveedor: 'Café La Esquina',
  fecha: '2026-12-24',
  total: 5900,
  categoria: 'alimentacion',
};

/** Los campos con problemas y su mensaje */
function errores(datos: unknown) {
  const resultado = esquemaGasto.safeParse(datos);
  return Object.fromEntries(
    resultado.error?.issues.map((i) => [i.path.join('.'), i.message]) ?? [],
  );
}

describe('esquemaGasto', () => {
  it('acepta una boleta simple y deja en null lo que no se sabe', () => {
    expect(esquemaGasto.parse(boleta)).toEqual({ ...boleta, rut: null, numero: null, iva: null });
  });

  it('en una factura pide además RUT, número e IVA', () => {
    expect(Object.keys(errores({ ...boleta, tipo: 'factura' }))).toEqual(['rut', 'numero', 'iva']);
  });

  it.each(['12.345.678-k', '12345678-K', ' 12345678-k '])('guarda igual el RUT "%s"', (rut) => {
    expect(esquemaGasto.parse({ ...boleta, rut }).rut).toBe('12345678-K');
  });

  it.each(['123', '12.345678-5', '12345678', ''])('rechaza el RUT "%s"', (rut) => {
    expect(errores({ ...boleta, rut })).toEqual({ rut: 'escribe el RUT así: 12.345.678-5' });
  });

  it.each([0, -100, 10.5, 100_000_000, '5900', null])('rechaza el total %p', (total) => {
    expect(Object.keys(errores({ ...boleta, total }))).toEqual(['total']);
  });

  it.each(['2026-02-30', '24-12-2026', ''])('rechaza la fecha "%s"', (fecha) => {
    expect(errores({ ...boleta, fecha })).toEqual({ fecha: 'escribe una fecha válida' });
  });

  it('rechaza un proveedor con solo espacios', () => {
    expect(errores({ ...boleta, proveedor: '   ' })).toEqual({ proveedor: 'escribe el proveedor' });
  });

  it('ignora los campos que el visitante no puede decidir', () => {
    const datos = esquemaGasto.parse({ ...boleta, estado: 'aprobado', espacio: 'otro' });
    expect(datos).not.toHaveProperty('estado');
    expect(datos).not.toHaveProperty('espacio');
  });
});
