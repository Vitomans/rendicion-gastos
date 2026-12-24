import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DatosGasto, Gasto } from './gasto';

/** Los cambios. Las lecturas las hace cada pantalla con httpResource. */
@Injectable({ providedIn: 'root' })
export class GastosService {
  private readonly http = inject(HttpClient);

  crear(datos: DatosGasto): Observable<Gasto> {
    return this.http.post<Gasto>('/api/gastos', datos);
  }

  editar(id: string, datos: DatosGasto): Observable<Gasto> {
    return this.http.put<Gasto>(`/api/gastos/${id}`, datos);
  }

  borrar(id: string): Observable<unknown> {
    return this.http.delete(`/api/gastos/${id}`);
  }
}
