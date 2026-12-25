const DIA = 24 * 60 * 60 * 1000;

/** El día en Chile ("2026-12-24"), sin importar en qué país esté el servidor. */
export function diaEnChile(momento: Date): string {
  // El formato de "en-CA" es justo año-mes-día
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(momento);
}

/** Cuántos días hay desde una fecha hasta otra. Es negativo si la primera es posterior. */
export function diasEntre(desde: string, hasta: string): number {
  return (Date.parse(hasta) - Date.parse(desde)) / DIA;
}

/** Resta días a una fecha "2026-12-24". */
export function restarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(fecha) - dias * DIA).toISOString().slice(0, 10);
}

/** Resta meses a un mes "2026-12". */
export function restarMeses(mes: string, cuantos: number): string {
  const [ano, numero] = mes.split('-').map(Number);
  return new Date(Date.UTC(ano, numero - 1 - cuantos, 1)).toISOString().slice(0, 7);
}

/** La última semana completa, de lunes a domingo. */
export function semanaAnterior(hoy: string): { desde: string; hasta: string } {
  // getUTCDay cuenta desde el domingo (0): así el lunes queda en 0 y el domingo en 6
  const desdeElLunes = (new Date(hoy).getUTCDay() + 6) % 7;
  return { desde: restarDias(hoy, desdeElLunes + 7), hasta: restarDias(hoy, desdeElLunes + 1) };
}

/** El último día de un mes: "2026-02" termina el "2026-02-28". */
export const finDeMes = (mes: string) => restarDias(`${restarMeses(mes, -1)}-01`, 1);
