import type { Request } from 'express';
import { isIPv6 } from 'node:net';

/**
 * Desde qué conexión llega el pedido, para contar las entradas.
 * Vercel anota la IP del visitante en "x-real-ip" y no deja que nadie la cambie. Fuera de Vercel
 * cualquiera podría inventarla, así que se usa la IP de la conexión.
 */
export function ipDelVisitante(pedido: Request, enVercel: boolean): string {
  const ip = (enVercel && pedido.get('x-real-ip')) || pedido.ip || 'desconocida';
  return comoVisitante(ip);
}

/** Una casa con IPv6 recibe millones de direcciones, que comparten los primeros 4 grupos. */
export function comoVisitante(ip: string): string {
  // Una IPv4 escrita como IPv6: "::ffff:190.20.30.40"
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (v4) return v4;
  if (!isIPv6(ip)) return ip;

  // "::" reemplaza todos los ceros que faltan para completar los 8 grupos
  const [inicio, fin] = ip.toLowerCase().split('::');
  const grupos = (parte?: string) => (parte ? parte.split(':') : []);
  const ceros = 8 - grupos(inicio).length - grupos(fin).length;
  const completos = [...grupos(inicio), ...Array<string>(ceros).fill('0'), ...grupos(fin)];
  return completos
    .slice(0, 4)
    .map((grupo) => parseInt(grupo, 16).toString(16))
    .join(':');
}
