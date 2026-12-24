import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';

export type EstadoDeLaApi = 'conectada' | 'sin conexión';

@Injectable({ providedIn: 'root' })
export class SaludService {
  private readonly http = inject(HttpClient);

  /** Le pregunta a la API si está funcionando. Si falla, no lanza un error: lo dice en el estado. */
  revisar(): Observable<EstadoDeLaApi> {
    return this.http.get<{ estado: string }>('/api/salud').pipe(
      map((respuesta): EstadoDeLaApi => (respuesta.estado === 'ok' ? 'conectada' : 'sin conexión')),
      catchError(() => of<EstadoDeLaApi>('sin conexión')),
    );
  }
}
