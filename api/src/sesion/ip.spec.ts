import type { Request } from 'express';
import { comoVisitante, ipDelVisitante } from './ip';

describe('comoVisitante', () => {
  it('deja igual una IPv4, aunque venga escrita como IPv6', () => {
    expect(comoVisitante('190.20.30.40')).toBe('190.20.30.40');
    expect(comoVisitante('::ffff:190.20.30.40')).toBe('190.20.30.40');
  });

  it('cuenta como un solo visitante a todas las IPv6 de una casa', () => {
    expect(comoVisitante('2800:300:6a11:0b20:1:2:3:4')).toBe('2800:300:6a11:b20');
    expect(comoVisitante('2800:300:6A11:b20::9')).toBe('2800:300:6a11:b20');
    expect(comoVisitante('2800:300:6a11:b21::9')).not.toBe('2800:300:6a11:b20');
  });

  it('entiende las direcciones acortadas', () => {
    expect(comoVisitante('2800::1')).toBe('2800:0:0:0');
    expect(comoVisitante('::1')).toBe('0:0:0:0');
  });
});

describe('ipDelVisitante', () => {
  const pedido = { ip: '10.0.0.1', get: () => '190.20.30.40' } as unknown as Request;

  it('solo le cree a la cabecera en Vercel', () => {
    expect(ipDelVisitante(pedido, true)).toBe('190.20.30.40');
    expect(ipDelVisitante(pedido, false)).toBe('10.0.0.1');
  });
});
