import { Consulta, describir, nombreDelGrupo } from './reporte';

const TODO: Consulta = {
  medida: 'total',
  categoria: null,
  estado: null,
  persona: null,
  proveedor: null,
  desde: null,
  hasta: null,
  montoMinimo: null,
  montoMaximo: null,
  agrupar: null,
};

describe('describir', () => {
  it('sin condiciones dice qué se suma', () => {
    expect(describir(TODO)).toEqual(['Todas las fechas', 'Enviados y aprobados']);
  });

  it('nombra todas las condiciones', () => {
    const partes = describir({
      ...TODO,
      categoria: 'alimentacion',
      estado: 'enviado',
      persona: 'Diego',
      proveedor: 'Café',
      desde: '2026-12-01',
      hasta: '2026-12-31',
      montoMinimo: 0,
      montoMaximo: 50000,
    });
    expect(partes).toHaveLength(7);
    expect(partes[0]).toMatch(/^0?1.*2026 al 31.*2026$/);
    expect(partes.slice(1)).toEqual([
      'Enviado',
      'Alimentación',
      'Persona: Diego',
      'Proveedor: Café',
      'Desde $0',
      'Hasta $50.000',
    ]);
  });
});

it('nombra los grupos como en el resto de la página', () => {
  expect(nombreDelGrupo('alimentacion', 'categoria')).toBe('Alimentación');
  expect(nombreDelGrupo('2026-12', 'mes')).toBe('Diciembre de 2026');
  expect(nombreDelGrupo('Diego Fuentes', 'persona')).toBe('Diego Fuentes');
});
