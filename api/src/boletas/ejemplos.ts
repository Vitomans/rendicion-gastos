import { restarDias } from '../gastos/fechas';

// Las boletas las dibuja la página (web/src/app/gastos/escaner/ejemplos.ts), con la fecha de ayer
// para que nunca queden viejas. Aquí está lo que la IA leyó en cada una.

export const EJEMPLOS = ['bencina', 'factura', 'almuerzo'] as const;
export type Ejemplo = (typeof EJEMPLOS)[number];

/** Respuestas reales de qwen3.8-27b (2026-12-24). La fecha se pone al momento, salvo la que tapó el café. */
const LECTURAS: Record<Ejemplo, Record<string, unknown>> = {
  bencina: {
    tipo: 'boleta',
    proveedor: 'SERVICENTRO EL ROBLE',
    rut: '77.654.321-7',
    numero: '190233',
    total: 40_500,
    efectivo: 50_000,
    vuelto: 9_500,
    iva: 6_466,
    categoria: 'combustible',
  },
  factura: {
    tipo: 'factura',
    proveedor: 'FERRETERÍA EL TORNILLO',
    rut: '77.777.777-7',
    numero: '1532',
    total: 57_120,
    efectivo: null,
    vuelto: null,
    iva: 9_120,
    categoria: 'materiales',
  },
  almuerzo: {
    tipo: 'boleta',
    proveedor: 'COCINERÍA LA ESPIGA',
    rut: '78.111.222-4',
    numero: '4821',
    fecha: null,
    total: 34_900,
    efectivo: null,
    vuelto: null,
    iva: null,
    categoria: 'alimentacion',
  },
};

export const lecturaDeEjemplo = (ejemplo: Ejemplo, hoy: string) => ({
  fecha: restarDias(hoy, 1),
  ...LECTURAS[ejemplo],
});
