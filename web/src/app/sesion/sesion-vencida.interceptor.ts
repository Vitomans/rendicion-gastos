import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { SesionService } from './sesion.service';

/** Si la API responde 401, la sesión terminó: vuelve a la entrada y lo explica. */
export const sesionVencida: HttpInterceptorFn = (pedido, siguiente) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  return siguiente(pedido).pipe(
    tap({
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          sesion.marcarVencida();
          void router.navigateByUrl('/');
        }
      },
    }),
  );
};
