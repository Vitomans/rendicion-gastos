import type { CookieOptions, Request } from 'express';

export const COOKIE = 'sesion';

/**
 * httpOnly: el JavaScript de la página no puede leerla.
 * sameSite: el navegador no la manda si otro sitio intenta usar la API a nombre del visitante.
 */
export const opcionesDeLaCookie = (segura: boolean): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: segura,
  path: '/api',
});

export function leerClave(pedido: Request): string | undefined {
  const clave: unknown = pedido.cookies?.[COOKIE];
  return typeof clave === 'string' ? clave : undefined;
}
