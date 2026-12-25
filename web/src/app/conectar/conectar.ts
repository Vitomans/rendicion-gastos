import { DOCUMENT } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MomentoPipe } from '../gastos/formatos';
import { mensajeDeError } from '../mensaje-de-error';
import { SesionService } from '../sesion/sesion.service';

interface Estado {
  conectado: boolean;
  usadaEn: string | null;
}

/** Crea la clave con que un asistente de IA entra por MCP a nombre de quien está mirando. */
@Component({
  selector: 'app-conectar',
  imports: [MomentoPipe],
  styleUrl: './conectar.css',
  templateUrl: './conectar.html',
})
export class Conectar {
  private readonly http = inject(HttpClient);
  private readonly usuario = inject(SesionService).usuario;
  private readonly direccion = `${inject(DOCUMENT).location.origin}/api/mcp`;

  protected readonly esJefe = computed(() => this.usuario()?.rol === 'jefe');
  protected readonly estado = httpResource<Estado>(() =>
    this.usuario() ? '/api/asistente' : undefined,
  );
  /** Solo se conoce al crearla. Al cambiar de rol se olvida: cada persona tiene la suya. */
  private readonly clave = linkedSignal<unknown, string | null>({
    source: this.usuario,
    computation: () => null,
  });
  protected readonly textos = computed(() => {
    const clave = this.clave();
    if (!clave) return null;
    const autorizacion = `Bearer ${clave}`;
    return [
      {
        id: 'comando',
        titulo: 'En Claude Code',
        ayuda: 'Pega esto en la terminal:',
        texto: `claude mcp add --transport http cuadra ${this.direccion} --header "Authorization: ${autorizacion}"`,
      },
      {
        id: 'json',
        titulo: 'En otro programa que use MCP',
        ayuda: 'Agrega esto a su configuración. El formato puede cambiar un poco en cada uno.',
        texto: JSON.stringify(
          {
            mcpServers: {
              cuadra: {
                type: 'http',
                url: this.direccion,
                headers: { Authorization: autorizacion },
              },
            },
          },
          null,
          2,
        ),
      },
    ];
  });
  protected readonly ocupado = signal(false);
  protected readonly mensaje = signal('');
  protected readonly error = signal('');

  protected crear() {
    return this.hacer(async () => {
      const pedido = this.http.post<{ clave: string }>('/api/asistente', {});
      this.clave.set((await firstValueFrom(pedido)).clave);
      this.mensaje.set('Clave creada. Cópiala ahora: no se vuelve a mostrar.');
    });
  }

  protected desconectar() {
    return this.hacer(async () => {
      await firstValueFrom(this.http.delete('/api/asistente'));
      this.clave.set(null);
      this.mensaje.set('Listo. Esa clave ya no sirve.');
    });
  }

  protected async copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      this.mensaje.set('Copiado.');
    } catch {
      this.mensaje.set('No se pudo copiar. Selecciona el texto y cópialo a mano.');
    }
  }

  private async hacer(accion: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    this.mensaje.set('');
    try {
      await accion();
      this.estado.reload();
    } catch (error) {
      this.error.set(mensajeDeError(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}
