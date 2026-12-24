import { z } from 'zod';
import { diasEntre } from '../gastos/fechas';
import { CATEGORIAS, type Gasto } from '../gastos/gasto.schema';
import { enPesos, revisarIva, revisarRut } from '../gastos/reglas';

// La IA lee y este código decide qué se acepta. Lo que no se entiende queda vacío: nunca se inventa.

export type DatosLeidos = {
  [Campo in 'proveedor' | 'rut' | 'numero' | 'fecha' | 'total' | 'iva' | 'categoria']:
    Gasto[Campo] | null;
} & Pick<Gasto, 'tipo'>;

export interface Lectura {
  datos: DatosLeidos;
  /** Qué debe mirar la persona, por campo */
  dudas: Partial<Record<keyof DatosLeidos, string>>;
}

const texto = (maximo: number) => z.string().trim().min(1).max(maximo).nullable().catch(null);

const monto = z
  .preprocess(
    // A veces la IA copia el monto como texto: "$ 40.500"
    (valor) =>
      typeof valor === 'string' && /^\$?\s*(\d+|\d{1,3}(\.\d{3})+)$/.test(valor.trim())
        ? Number(valor.replace(/\D/g, ''))
        : valor,
    z.number().int().min(0).max(99_999_999).nullable(),
  )
  .catch(null);

const rut = z
  .string()
  .transform((valor) => valor.replace(/[^\dkK]/g, '').toUpperCase())
  .pipe(z.string().regex(/^\d{7,8}[\dK]$/))
  .transform((valor) => `${valor.slice(0, -1)}-${valor.slice(-1)}`)
  .nullable()
  .catch(null);

/** Cada campo se revisa por separado: si uno viene mal, se pierde ese y no la lectura entera. */
const esquema = z.object({
  tipo: z.enum(['boleta', 'factura']).nullable().catch(null),
  proveedor: texto(120),
  rut,
  numero: texto(20),
  fecha: z.iso.date().nullable().catch(null),
  total: monto,
  efectivo: monto,
  vuelto: monto,
  iva: monto,
  categoria: z.enum(CATEGORIAS).nullable().catch(null),
});

/** Convierte lo que dijo la IA en datos para el formulario, o null si la foto no parece una boleta. */
export function interpretar(cruda: unknown, hoy: string): Lectura | null {
  const leido = esquema.safeParse(cruda).data;
  if (!leido || (!leido.proveedor && !leido.total)) return null;

  const { efectivo, vuelto, tipo, ...campos } = leido;
  const dudas: Lectura['dudas'] = {};
  const { total, duda } = revisarTotal(leido.total, efectivo, vuelto);
  const datos: DatosLeidos = { ...campos, total, tipo: tipo ?? 'boleta' };

  if (!tipo) dudas.tipo = 'No quedó claro si es boleta o factura.';
  if (duda) dudas.total = duda;
  const rutMalo = revisarRut(datos.rut);
  if (rutMalo) dudas.rut = rutMalo;
  if (datos.fecha && diasEntre(datos.fecha, hoy) < 0) dudas.fecha = 'La fecha está en el futuro.';
  const ivaMalo = datos.total && revisarIva(datos.iva, datos.total);
  if (ivaMalo) dudas.iva = ivaMalo;

  const obligatorios: (keyof DatosLeidos)[] = ['proveedor', 'fecha', 'total', 'categoria'];
  if (tipo === 'factura') obligatorios.push('rut', 'numero', 'iva');
  for (const campo of obligatorios) {
    if (datos[campo] === null) dudas[campo] = 'No se pudo leer. Complétalo.';
  }
  return { datos, dudas };
}

/**
 * El error más común de la IA es tomar el efectivo como total. Si la boleta trae efectivo y vuelto,
 * el total se puede calcular.
 */
function revisarTotal(total: number | null, efectivo: number | null, vuelto: number | null) {
  const leido = total || null; // un total de 0 no sirve
  if (efectivo === null || vuelto === null || efectivo <= vuelto) return { total: leido };
  const calculado = efectivo - vuelto;
  // Al pagar en efectivo se redondea a la decena: 5 pesos de diferencia es normal
  if (leido !== null && Math.abs(leido - calculado) <= 5) return { total: leido };
  if (leido === null || leido === efectivo) {
    return { total: calculado, duda: 'Se calculó con el efectivo menos el vuelto.' };
  }
  return {
    total: leido,
    duda: `El efectivo menos el vuelto da ${enPesos(calculado)}. Revisa cuál es el total.`,
  };
}
