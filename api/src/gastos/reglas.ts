import { diaEnChile, diasEntre } from './fechas';
import type { Categoria, Gasto } from './gasto.schema';

// Las reglas avisan y las personas deciden: un aviso no impide enviar ni aprobar.
// Cada regla es una función sin base de datos: recibe datos y devuelve un mensaje, o null si está bien.

export const LIMITES: Record<Categoria, number> = {
  transporte: 40_000,
  combustible: 60_000,
  alimentacion: 30_000,
  alojamiento: 90_000,
  materiales: 150_000,
  otros: 50_000,
};
export const DIAS_MAXIMOS = 30;

/** Lo que las reglas necesitan saber de un gasto */
export type GastoARevisar = Pick<
  Gasto,
  | '_id'
  | 'autor'
  | 'proveedor'
  | 'rut'
  | 'numero'
  | 'fecha'
  | 'total'
  | 'iva'
  | 'categoria'
  | 'estado'
  | 'historial'
>;

export interface Aviso {
  regla: 'repetido' | 'limite' | 'fecha' | 'rut' | 'iva';
  mensaje: string;
}

export const enPesos = (monto: number) =>
  `$${new Intl.NumberFormat('es-CL', { useGrouping: true }).format(monto)}`;

export function revisarLimite(categoria: Categoria, total: number): string | null {
  const limite = LIMITES[categoria];
  return total > limite ? `Supera el límite de ${enPesos(limite)} para esta categoría.` : null;
}

export function revisarFecha(fecha: string, dia: string): string | null {
  const dias = diasEntre(fecha, dia);
  if (dias < 0) return 'La fecha del documento está en el futuro.';
  if (dias > DIAS_MAXIMOS) return `El documento tiene más de ${DIAS_MAXIMOS} días.`;
  return null;
}

/** El último dígito del RUT se calcula con los demás ("módulo 11"): así se nota si uno está mal. */
export function digitoVerificador(cuerpo: string): string {
  const suma = cuerpo
    .split('')
    .reverse()
    .reduce((total, digito, i) => total + Number(digito) * (2 + (i % 6)), 0);
  const resto = 11 - (suma % 11);
  return resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
}

export function revisarRut(rut: string | null): string | null {
  if (rut === null) return null;
  const [cuerpo, digito] = rut.split('-');
  return digitoVerificador(cuerpo) === digito
    ? null
    : 'El RUT no es válido: su último dígito no calza.';
}

/** El total incluye 19 % de IVA. Un documento exento lleva 0. */
export function revisarIva(iva: number | null, total: number): string | null {
  if (iva === null || iva === 0) return null;
  const esperado = Math.round((total * 19) / 119);
  // Se perdonan 2 pesos, porque cada negocio redondea a su manera
  return Math.abs(iva - esperado) <= 2
    ? null
    : `El IVA no calza con el total: debería ser cerca de ${enPesos(esperado)}.`;
}

const sinTildes = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Si los dos llevan número, manda el número. Si falta alguno, se comparan proveedor, fecha y total. */
export function esElMismoDocumento(a: GastoARevisar, b: GastoARevisar): boolean {
  const mismoProveedor =
    a.rut && b.rut ? a.rut === b.rut : sinTildes(a.proveedor) === sinTildes(b.proveedor);
  if (!mismoProveedor) return false;
  if (a.numero && b.numero) return a.numero === b.numero;
  return a.fecha === b.fecha && a.total === b.total;
}

export function buscarRepetido(
  gasto: GastoARevisar,
  otros: GastoARevisar[],
): GastoARevisar | undefined {
  return otros.find(
    (otro) =>
      !otro._id.equals(gasto._id) &&
      // Uno rechazado no se paga, y el borrador de otra persona todavía es privado
      otro.estado !== 'rechazado' &&
      (otro.estado !== 'borrador' || otro.autor.id === gasto.autor.id) &&
      esElMismoDocumento(gasto, otro),
  );
}

/** Pasa todas las reglas. Un gasto ya aprobado o rechazado no lleva avisos: la decisión está tomada. */
export function revisar(gasto: GastoARevisar, otros: GastoARevisar[], ahora: Date): Aviso[] {
  if (gasto.estado !== 'borrador' && gasto.estado !== 'enviado') return [];
  // La antigüedad se cuenta hasta el día en que se envió: si el jefe demora, no es culpa del trabajador
  const envio =
    gasto.estado === 'enviado' ? gasto.historial.findLast((m) => m.accion === 'enviado') : null;
  const dia = diaEnChile(envio?.cuando ?? ahora);

  const resultados: [Aviso['regla'], string | null][] = [
    [
      'repetido',
      buscarRepetido(gasto, otros) ? 'Este documento parece estar en otro gasto.' : null,
    ],
    ['limite', revisarLimite(gasto.categoria, gasto.total)],
    ['fecha', revisarFecha(gasto.fecha, dia)],
    ['rut', revisarRut(gasto.rut)],
    ['iva', revisarIva(gasto.iva, gasto.total)],
  ];
  return resultados.flatMap(([regla, mensaje]) => (mensaje ? [{ regla, mensaje }] : []));
}
