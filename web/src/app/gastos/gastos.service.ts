import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DatosGasto, Gasto, Lectura } from './gasto';

/** Los cambios. Las lecturas las hace cada pantalla con httpResource. */
@Injectable({ providedIn: 'root' })
export class GastosService {
  private readonly http = inject(HttpClient);

  /** Sube la foto y la lee. Un ejemplo ya viene leído y no gasta la cuota de la IA. */
  leerBoleta(foto: Blob, ejemplo?: string): Observable<Lectura> {
    const cuerpo = new FormData();
    if (ejemplo) cuerpo.set('ejemplo', ejemplo);
    cuerpo.set('foto', foto, 'boleta.jpg');
    return this.http.post<Lectura>('/api/boletas', cuerpo);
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
