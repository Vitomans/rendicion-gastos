import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { mensajeDeError } from '../../mensaje-de-error';
import { enPesos } from '../../gastos/formatos';
import { SesionService } from '../../sesion/sesion.service';
import { Barra, Barras } from '../barras';
import { describir, nombreDelGrupo, Respuesta } from '../reporte';

interface Sugerida {
  id: string;
  texto: string;
}

/** "¿Cuánto gastamos en transporte este mes?" La IA entiende la pregunta y la API saca la cuenta. */
@Component({
  selector: 'app-preguntas',
  imports: [Barras, RouterLink],
  styleUrl: './preguntas.css',
  templateUrl: './preguntas.html',
})
export class Preguntas {
  private readonly http = inject(HttpClient);
  private readonly usuario = inject(SesionService).usuario;

  protected readonly sugeridas = httpResource<Sugerida[]>(() =>
    this.usuario() ? '/api/preguntas' : undefined,
  );
  protected readonly escrita = signal('');
  /** La pregunta que se está respondiendo o que ya se respondió */
  protected readonly hecha = signal('');
  protected readonly respuesta = signal<Respuesta | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  protected readonly busqueda = computed(() => {
    const consulta = this.respuesta()?.consulta;
    return consulta ? describir(consulta) : [];
  });
  protected readonly grupos = computed<Barra[]>(() => {
    const respuesta = this.respuesta();
    if (!respuesta?.consulta) return [];
    const { medida, agrupar } = respuesta.consulta;
    return respuesta.grupos.map(({ nombre, valor }) => ({
      nombre: nombreDelGrupo(nombre, agrupar),
      valor,
      texto: medida === 'cantidad' ? String(valor) : enPesos(valor),
    }));
  });

  /** Al comparar, la respuesta es el grupo más alto. Con un empate no hay uno solo que nombrar. */
  protected readonly ganador = computed(() => {
    const [primero, segundo] = [...this.grupos()].sort((a, b) => b.valor - a.valor);
    return primero && primero.valor !== segundo?.valor ? primero : null;
  });

  protected preguntar(evento: Event) {
    evento.preventDefault();
    const pregunta = this.escrita().trim();
    if (pregunta.length < 3) return;
    return this.pedir(pregunta, this.http.post<Respuesta>('/api/preguntas', { pregunta }));
  }

  protected usarSugerida({ id, texto }: Sugerida) {
    this.escrita.set(texto);
    return this.pedir(texto, this.http.get<Respuesta>(`/api/preguntas/${id}`));
  }

  private async pedir(pregunta: string, pedido: Observable<Respuesta>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    this.respuesta.set(null);
    this.hecha.set(pregunta);
    try {
      this.respuesta.set(await firstValueFrom(pedido));
    } catch (error) {
      this.error.set(mensajeDeError(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}
