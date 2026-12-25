import { DiaPipe, enPesos, leerPesos, nombreDelMes, rutConPuntos, ultimosMeses } from './formatos';

describe('leerPesos', () => {
  it.each([
    ['12500', 12500],
    ['12.500', 12500],
    [' $ 1.234.567 ', 1234567],
    ['0', 0],
  ])('entiende "%s"', (texto, monto) => {
    expect(leerPesos(texto)).toBe(monto);
  });

  it.each(['', 'hola', '12,5', '12.5', '1.2345', '-100', '1 000'])('no adivina "%s"', (texto) => {
    expect(leerPesos(texto)).toBeNull();
  });
});

describe('formatos', () => {
  it('pone los puntos de miles también en montos de 4 cifras', () => {
    expect(enPesos(5900)).toBe('$5.900');
    expect(enPesos(1234567)).toBe('$1.234.567');
  });

  it('pone los puntos del RUT', () => {
    expect(rutConPuntos('12345678-K')).toBe('12.345.678-K');
    expect(rutConPuntos('5126663-3')).toBe('5.126.663-3');
  });

  it('muestra el mismo día del documento, sin correrlo por la zona horaria', () => {
    expect(new DiaPipe().transform('2026-12-01')).toBe('01-12-2026');
  });
});

describe('meses', () => {
  it('cuenta hacia atrás y cruza el año', () => {
    expect(ultimosMeses(3, '2027-01-31')).toEqual(['2027-01', '2026-12', '2026-11']);
  });

  it('escribe el nombre del mes', () => {
    expect(nombreDelMes('2026-12')).toBe('Diciembre de 2026');
  });
});
