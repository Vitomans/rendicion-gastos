import { diaEnChile, finDeMes, restarDias, restarMeses, semanaAnterior } from './fechas';

describe('diaEnChile', () => {
  it('sigue siendo el día anterior en Chile cuando en Londres ya pasó la medianoche', () => {
    expect(diaEnChile(new Date('2026-12-25T02:30:00Z'))).toBe('2026-12-24');
  });
});

describe('restarDias', () => {
  it('cruza el mes, el año y los años bisiestos', () => {
    expect(restarDias('2026-12-24', 0)).toBe('2026-12-24');
    expect(restarDias('2027-01-02', 3)).toBe('2026-12-30');
    expect(restarDias('2028-03-01', 1)).toBe('2028-02-29');
  });
});

describe('meses', () => {
  it('resta y suma meses cruzando el año', () => {
    expect(restarMeses('2027-01', 2)).toBe('2026-11');
    expect(restarMeses('2026-12', -1)).toBe('2027-01');
  });

  it.each([
    ['2026-02', '2026-02-28'],
    ['2028-02', '2028-02-29'],
    ['2026-12', '2026-12-31'],
  ])('%s termina el %s', (mes, fin) => {
    expect(finDeMes(mes)).toBe(fin);
  });
});

describe('semanaAnterior', () => {
  it.each([
    ['un lunes', '2026-12-21'],
    ['un viernes', '2026-12-25'],
    ['un domingo', '2026-12-27'],
  ])('va de lunes a domingo, mirada desde %s', (_dia, hoy) => {
    expect(semanaAnterior(hoy)).toEqual({ desde: '2026-12-14', hasta: '2026-12-20' });
  });
});
