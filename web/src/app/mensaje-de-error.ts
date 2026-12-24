import { HttpErrorResponse } from '@angular/common/http';

/** El mensaje de la API si lo mandó; si no, uno general. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500) {
    const mensaje: unknown = error.error?.message;
    if (typeof mensaje === 'string') return mensaje;
  }
  return 'No se pudo conectar. Prueba de nuevo en unos segundos.';
}
