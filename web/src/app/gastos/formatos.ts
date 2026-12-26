import { Pipe, PipeTransform } from '@angular/core';

const miles = new Intl.NumberFormat('es-CL', { useGrouping: true });
// La fecha del gasto es un día, sin hora: se lee y se muestra en UTC para que no se corra
const dia = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'UTC' });
const diaCorto = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const mesLargo = new Intl.DateTimeFormat('es-CL', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const momento = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });

export const enPesos = (monto: number) => `$${miles.format(monto)}`;

/**
 * Lee un monto como se escribe en Chile: "12.500", "$ 12.500" y "12500" son 12500.
 * Devuelve null si no se entiende. "12,5" o "12.5" no se adivinan.
 */
export function leerPesos(texto: string): number | null {
  const limpio = texto.replace(/^\s*\$?\s*|\s+$/g, '');
  return /^(\d+|\d{1,3}(\.\d{3})+)$/.test(limpio) ? Number(limpio.replaceAll('.', '')) : null;
}

/** Guardado: "12345678-5". En pantalla: "12.345.678-5". */
export function rutConPuntos(rut: string): string {
  const [cuerpo, verificador] = rut.split('-');
  return `${miles.format(Number(cuerpo))}-${verificador}`;
}

export function hoyEnChile(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** El mes de hoy y los anteriores, del más nuevo al más antiguo: "2026-12", "2026-11"… */
export function ultimosMeses(cuantos: number, hoy = hoyEnChile()): string[] {
  const [ano, mes] = hoy.split('-').map(Number);
  return Array.from({ length: cuantos }, (_, i) =>
    new Date(Date.UTC(ano, mes - 1 - i, 1)).toISOString().slice(0, 7),
  );
}

/** "2026-12" es "Diciembre de 2026" */
export function nombreDelMes(mes: string): string {
  const nombre = mesLargo.format(new Date(`${mes}-01`));
  return nombre[0].toUpperCase() + nombre.slice(1);
}

export function ayerEnChile(): string {
  const ayer = new Date(hoyEnChile());
  ayer.setUTCDate(ayer.getUTCDate() - 1);
  return ayer.toISOString().slice(0, 10);
}

@Pipe({ name: 'pesos' })
export class PesosPipe implements PipeTransform {
  transform = enPesos;
}

@Pipe({ name: 'rut' })
export class RutPipe implements PipeTransform {
  transform = rutConPuntos;
}

@Pipe({ name: 'dia' })
export class DiaPipe implements PipeTransform {
  transform = (fecha: string) => dia.format(new Date(fecha));
}

@Pipe({ name: 'momento' })
export class MomentoPipe implements PipeTransform {
  transform = (fecha: string) => momento.format(new Date(fecha));
}

/** "24 dic": para listas que ya dicen el año */
@Pipe({ name: 'diaCorto' })
export class DiaCortoPipe implements PipeTransform {
  transform = (fecha: string) => diaCorto.format(new Date(fecha)).replace('.', '');
}
