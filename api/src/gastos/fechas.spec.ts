import { diaEnChile, restarDias } from './fechas';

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
