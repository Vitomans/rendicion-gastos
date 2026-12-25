import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Estado } from '../gastos/gasto';
import { SesionService } from '../sesion/sesion.service';

/** Un mensaje de las automatizaciones, para quien está mirando */
export interface AvisoAutomatico {
  id: string;
  tipo: 'pendientes' | 'semana';
  titulo: string;
  texto: string;
  /** true si venía con los datos de ejemplo y no lo mandó n8n */
  ejemplo: boolean;
  leido: boolean;
  creadoEn: string;
  gastos: { id: string; proveedor: string; total: number; estado: Estado }[];
}

/** Lo comparten el menú, que muestra cuántos hay sin leer, y la pantalla de avisos. */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly http = inject(HttpClient);
  private readonly usuario = inject(SesionService).usuario;

  readonly avisos = httpResource<AvisoAutomatico[]>(() =>
    this.usuario() ? '/api/avisos' : undefined,
  );
  /** Ya se abrió la pantalla. Vuelve a false cada vez que llega una lista nueva. */
  private readonly vistos = linkedSignal({
    source: () => (this.avisos.hasValue() ? this.avisos.value() : undefined),
    computation: () => false,
  });
  readonly sinLeer = computed(() =>
    this.avisos.hasValue() && !this.vistos()
      ? this.avisos.value().filter((aviso) => !aviso.leido).length
      : 0,
  );

  /** La lista no se cambia: la pantalla sigue mostrando cuáles son nuevos. */
  async marcarLeidos(): Promise<void> {
    if (!this.sinLeer()) return;
    this.vistos.set(true);
    try {
      await firstValueFrom(this.http.post('/api/avisos/leidos', {}));
    } catch {
      // No es grave: seguirán como nuevos la próxima vez
    }
  }
}
