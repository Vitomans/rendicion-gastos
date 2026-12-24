import { esquemaGasto } from './datos-gasto';
import { EJEMPLOS, historialDe } from './ejemplos';

const AHORA = new Date('2026-12-24T12:00:00Z');

describe('gastos de ejemplo', () => {
  it.each(EJEMPLOS)('$datos.proveedor cumple lo mismo que se le pide a un visitante', (ejemplo) => {
    expect(esquemaGasto.safeParse({ ...ejemplo.datos, fecha: '2026-12-24' }).success).toBe(true);
  });

  it.each(EJEMPLOS)('el historial de $datos.proveedor calza con su estado', (ejemplo) => {
    const historial = historialDe(ejemplo, '2026-12-24', AHORA);
    const ultimo = historial.at(-1)!;
    expect(ultimo.accion).toBe(ejemplo.estado === 'borrador' ? 'creado' : ejemplo.estado);
    expect(historial.every((m) => m.cuando <= AHORA)).toBe(true);
  });
});
