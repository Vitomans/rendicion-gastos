import type { Imagen } from './lector';

/** Reconoce la imagen por sus primeros bytes. El nombre y el tipo que manda el navegador se pueden falsear. */
export function tipoDeImagen(datos: Buffer): Imagen['tipo'] | null {
  if (datos.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (datos.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  return null;
}
