import { Types } from 'mongoose';
import {
  digitoVerificador,
  type GastoARevisar,
  revisar,
  revisarFecha,
  revisarIva,
  revisarLimite,
  revisarRut,
} from './reglas';

const AHORA = new Date('2026-12-24T15:00:00Z');

const gasto = (cambios: Partial<GastoARevisar> = {}): GastoARevisar => ({
  _id: new Types.ObjectId(),
  autor: { id: 'camila', nombre: 'Camila Soto' },
  proveedor: 'Café La Esquina',
  rut: null,
  numero: '100',
  fecha: '2026-12-20',
  total: 11_900,
  iva: 1_900,
  categoria: 'alimentacion',
  estado: 'borrador',
  historial: [],
  ...cambios,
});
const reglas = (g: GastoARevisar, otros: GastoARevisar[] = []) =>
  revisar(g, [g, ...otros], AHORA).map((aviso) => aviso.regla);

describe('reglas simples', () => {
  it('avisa solo al pasar el límite, no al llegar justo', () => {
    expect(revisarLimite('alimentacion', 30_000)).toBeNull();
    expect(revisarLimite('alimentacion', 30_001)).toContain('$30.000');
  });

  it('acepta desde hoy hasta 30 días atrás', () => {
    expect(revisarFecha('2026-12-24', '2026-12-24')).toBeNull();
    expect(revisarFecha('2026-11-24', '2026-12-24')).toBeNull();
    expect(revisarFecha('2026-11-23', '2026-12-24')).toContain('más de 30 días');
    expect(revisarFecha('2026-12-25', '2026-12-24')).toContain('futuro');
  });

  it.each([
    ['11111111', '1'],
    ['12345678', '5'],
    ['1000005', 'K'],
    ['1000013', '0'],
  ])('calcula el dígito del RUT %s', (cuerpo, digito) => {
    expect(digitoVerificador(cuerpo)).toBe(digito);
  });

  it('avisa si el RUT está mal, y no si falta', () => {
    expect(revisarRut('12345678-5')).toBeNull();
    expect(revisarRut('12345678-9')).toContain('no es válido');
    expect(revisarRut(null)).toBeNull();
  });

  it('revisa el IVA con 2 pesos de margen y acepta los exentos', () => {
    expect(revisarIva(1_900, 11_900)).toBeNull();
    expect(revisarIva(1_902, 11_900)).toBeNull();
    expect(revisarIva(1_903, 11_900)).toContain('$1.900');
    expect(revisarIva(0, 11_900)).toBeNull();
    expect(revisarIva(null, 11_900)).toBeNull();
  });
});

describe('documento repetido', () => {
  it('no se compara consigo mismo', () => {
    expect(reglas(gasto())).toEqual([]);
  });

  it('reconoce el mismo número y proveedor, aunque cambien las tildes', () => {
    expect(reglas(gasto(), [gasto({ proveedor: 'CAFE LA ESQUINA', total: 1 })])).toEqual([
      'repetido',
    ]);
  });

  it('con números distintos no es repetido, aunque calce lo demás', () => {
    expect(reglas(gasto(), [gasto({ numero: '101' })])).toEqual([]);
  });

  it('sin número compara proveedor, fecha y total', () => {
    expect(reglas(gasto({ numero: null }), [gasto()])).toEqual(['repetido']);
    expect(reglas(gasto({ numero: null }), [gasto({ total: 5_000 })])).toEqual([]);
  });

  it('con RUT en los dos, manda el RUT y no el nombre', () => {
    const a = gasto({ rut: '11111111-1' });
    expect(reglas(a, [gasto({ rut: '22222222-2' })])).toEqual([]);
    expect(reglas(a, [gasto({ rut: '11111111-1', proveedor: 'Otro nombre' })])).toEqual([
      'repetido',
    ]);
  });

  it('ignora los rechazados y los borradores de otras personas', () => {
    const autor = { id: 'diego', nombre: 'Diego Fuentes' };
    expect(reglas(gasto(), [gasto({ estado: 'rechazado' }), gasto({ autor })])).toEqual([]);
    expect(reglas(gasto(), [gasto({ autor, estado: 'aprobado' })])).toEqual(['repetido']);
  });
});

describe('cuándo se revisa', () => {
  const malo = { total: 90_000, iva: 5, fecha: '2026-01-01', rut: '12345678-9' };

  it('junta todos los avisos', () => {
    expect(reglas(gasto(malo))).toEqual(['limite', 'fecha', 'rut', 'iva']);
  });

  it('no avisa en un gasto ya aprobado o rechazado', () => {
    expect(reglas(gasto({ ...malo, estado: 'aprobado' }))).toEqual([]);
    expect(reglas(gasto({ ...malo, estado: 'rechazado' }))).toEqual([]);
  });

  it('cuenta la antigüedad hasta el envío, no hasta que el jefe lo mira', () => {
    const cuando = new Date('2026-11-10T15:00:00Z');
    const historial = [{ accion: 'enviado' as const, quien: 'Camila Soto', cuando, motivo: null }];
    expect(reglas(gasto({ fecha: '2026-11-01', estado: 'enviado', historial }))).toEqual([]);
    expect(reglas(gasto({ fecha: '2026-11-01', historial }))).toEqual(['fecha']);
  });
});
