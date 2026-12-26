import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { interpretar } from '../src/boletas/interpretar';
import { TODO } from '../src/reportes/consulta';
import { BOLETAS, HOY } from './casos';
import { evaluarBoleta, evaluarPregunta } from './evaluar';

describe('evaluarBoleta', () => {
  const espera = BOLETAS[0].espera!;
  const lectura = (cambios = {}, dudas = {}) => ({ datos: { ...espera, ...cambios }, dudas });

  it('no le importan las mayúsculas ni las tildes del nombre', () => {
    const notas = evaluarBoleta(espera, lectura({ proveedor: 'CAFE BAR LOS TILOS' }));
    expect(new Set(Object.values(notas))).toEqual(new Set(['bien']));
  });

  it('distingue un error que se avisa de uno que pasa callado', () => {
    expect(evaluarBoleta(espera, lectura({ total: 1 })).total).toBe('callado');
    expect(evaluarBoleta(espera, lectura({ total: 1 }, { total: 'Revisa' })).total).toBe('avisado');
    expect(evaluarBoleta(espera, null).total).toBe('avisado');
  });

  it('inventar una boleta donde no hay es un error callado', () => {
    expect(evaluarBoleta(null, null).total).toBe('bien');
    expect(evaluarBoleta(null, lectura()).total).toBe('callado');
  });
});

describe('evaluarPregunta', () => {
  it('acepta cualquiera de las consultas esperadas, y solo esas', () => {
    const espera = [{ ...TODO, persona: 'Diego' }, null];
    expect(evaluarPregunta(espera, { ...TODO, persona: 'diego' })).toBe(true);
    expect(evaluarPregunta(espera, null)).toBe(true);
    expect(evaluarPregunta(espera, { ...TODO, persona: 'Diego', categoria: 'otros' })).toBe(false);
    expect(evaluarPregunta([TODO], null)).toBe(false);
  });
});

describe('casos', () => {
  it.each(BOLETAS)('$foto tiene su foto y se puede aprobar', ({ foto, espera }) => {
    expect(existsSync(join(__dirname, 'boletas', `${foto}.jpg`))).toBe(true);
    // Una lectura perfecta debe pasar por interpretar() sin cambiar
    expect(interpretar(espera ?? { tipo: 'otro' }, HOY)?.datos ?? null).toEqual(espera);
  });
});
