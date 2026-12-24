import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

export type Rol = 'trabajador' | 'jefe';

export interface Usuario {
  id: string;
  nombre: string;
  rol: Rol;
}

interface Respuesta {
  usuario: Usuario | null;
}

/** Quién está dentro. La clave de la sesión va en una cookie que este código no puede leer. */
@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly http = inject(HttpClient);
  private readonly actual = signal<Usuario | null>(null);
  private cargada = false;

  readonly usuario = this.actual.asReadonly();
  /** true si lo sacaron porque pasaron las 24 horas. Sirve para explicarlo en la entrada. */
  readonly vencida = signal(false);

  /** La primera vez le pregunta a la API si la cookie sigue sirviendo. Después usa lo que ya sabe. */
  async cargar(): Promise<Usuario | null> {
    if (!this.cargada) {
      try {
        await this.guardar(this.http.get<Respuesta>('/api/sesion'));
      } catch {
        // Sin conexión se muestra la entrada. Al cambiar de página se vuelve a preguntar.
        return null;
      }
    }
    return this.actual();
  }

  /** Si ya había entrado con otro rol, la API conserva los mismos gastos. */
  entrar(rol: Rol): Promise<void> {
    return this.guardar(this.http.post<Respuesta>('/api/sesion', { rol }));
  }

  async salir(): Promise<void> {
    await firstValueFrom(this.http.delete('/api/sesion'));
    this.actual.set(null);
  }

  marcarVencida(): void {
    this.actual.set(null);
    this.vencida.set(true);
  }

  private async guardar(pedido: Observable<Respuesta>): Promise<void> {
    const { usuario } = await firstValueFrom(pedido);
    this.actual.set(usuario);
    this.cargada = true;
    if (usuario) this.vencida.set(false);
  }
}
