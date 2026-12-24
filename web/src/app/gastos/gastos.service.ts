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
