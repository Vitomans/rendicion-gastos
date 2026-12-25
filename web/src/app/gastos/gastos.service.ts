import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { EMPTY, expand, Observable, retry, switchMap, timer } from 'rxjs';
import type { Fila } from './importar/importar';
import { DatosGasto, Gasto, Lectura } from './gasto';

/** Cada cuánto se pregunta por una foto que está en la fila */
const PAUSA = 1500;

/** Los cambios. Las lecturas las hace cada pantalla con httpResource. */
@Injectable({ providedIn: 'root' })
export class GastosService {
  private readonly http = inject(HttpClient);

  /**
   * Sube la foto y avisa cómo va hasta que se termina de leer. Si la API la dejó en la fila, se vuelve a
   * preguntar cada poco. Un ejemplo ya viene leído y no gasta la cuota de la IA.
   */
  leerBoleta(foto: Blob, ejemplo?: string): Observable<Lectura> {
    const cuerpo = new FormData();
    if (ejemplo) cuerpo.set('ejemplo', ejemplo);
    cuerpo.set('foto', foto, 'boleta.jpg');
    return this.http
      .post<Lectura>('/api/boletas', cuerpo)
      .pipe(
        expand(({ leyendo, foto }) =>
          leyendo ? timer(PAUSA).pipe(switchMap(() => this.verLectura(foto))) : EMPTY,
        ),
      );
  }

  private verLectura(foto: string): Observable<Lectura> {
    // Si se corta internet un momento, no se pierde la lectura
    return this.http.get<Lectura>(`/api/boletas/${foto}`).pipe(retry({ count: 3, delay: PAUSA }));
  }

  /** Dice qué se entendió de cada fila, sin guardar nada. */
  revisarPlanilla(archivo: Blob): Observable<Fila[]> {
    const cuerpo = new FormData();
    cuerpo.set('archivo', archivo, 'gastos.xlsx');
    return this.http.post<Fila[]>('/api/planillas/revisar', cuerpo);
  }

  importar(archivo: Blob, filas: number[]): Observable<{ guardados: number }> {
    const cuerpo = new FormData();
    cuerpo.set('filas', filas.join(','));
    cuerpo.set('archivo', archivo, 'gastos.xlsx');
    return this.http.post<{ guardados: number }>('/api/planillas/importar', cuerpo);
  }

  crear(datos: DatosGasto, foto: string | null = null): Observable<Gasto> {
    return this.http.post<Gasto>('/api/gastos', { ...datos, foto });
  }

  editar(id: string, datos: DatosGasto): Observable<Gasto> {
    return this.http.put<Gasto>(`/api/gastos/${id}`, datos);
  }

  enviar(id: string): Observable<Gasto> {
    return this.http.post<Gasto>(`/api/gastos/${id}/enviar`, {});
  }

  aprobar(id: string): Observable<Gasto> {
    return this.http.post<Gasto>(`/api/gastos/${id}/aprobar`, {});
  }

  rechazar(id: string, motivo: string): Observable<Gasto> {
    return this.http.post<Gasto>(`/api/gastos/${id}/rechazar`, { motivo });
  }

  borrar(id: string): Observable<unknown> {
    return this.http.delete(`/api/gastos/${id}`);
  }
}
