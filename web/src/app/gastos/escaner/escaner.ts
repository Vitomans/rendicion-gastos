import { Component, computed, inject, OnDestroy, output, signal } from '@angular/core';
import { lastValueFrom, Subject, takeUntil, tap } from 'rxjs';
import { mensajeDeError } from '../../mensaje-de-error';
import { ayerEnChile, DiaPipe } from '../formatos';
import { Lectura } from '../gasto';
import { GastosService } from '../gastos.service';
import { achicar } from './achicar';
import { comoDireccion, dibujar, Ejemplo, EJEMPLOS } from './ejemplos';

export interface Escaneo {
  lectura: Lectura;
  /** La foto que se subió, para mostrarla al lado del formulario */
  foto: Blob;
}

/** Cuántas veces se pregunta por la foto antes de avisar que hay fila: unos 8 segundos */
const VUELTAS_NORMALES = 5;

/** Recibe la foto de una boleta, la manda a leer y avisa cuando está lista. */
@Component({
  selector: 'app-escaner',
  styleUrl: './escaner.css',
  templateUrl: './escaner.html',
})
export class Escaner implements OnDestroy {
  private readonly servicio = inject(GastosService);

  readonly leida = output<Escaneo>();
  readonly aMano = output<void>();

  protected readonly ejemplos = EJEMPLOS.map((ejemplo) => ({
    ...ejemplo,
    imagen: comoDireccion(dibujar(ejemplo, new DiaPipe().transform(ayerEnChile()))),
  }));
  /** La foto que se está leyendo */
  protected readonly leyendo = signal('');
  protected readonly ocupado = computed(() => this.leyendo() !== '');
  /** La foto que lleva rato en la fila: se ofrece seguir sin esperarla */
  protected readonly enFila = signal<Escaneo | null>(null);
  protected readonly encima = signal(false);
  protected readonly error = signal('');

  private readonly cancelado = new Subject<void>();

  protected elegir(evento: Event) {
    const campo = evento.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    // Sin esto, elegir la misma foto otra vez no avisaría
    campo.value = '';
    if (archivo) void this.leerArchivo(archivo);
  }

  protected soltar(evento: DragEvent) {
    evento.preventDefault();
    this.encima.set(false);
    const archivo = evento.dataTransfer?.files[0];
    if (archivo) void this.leerArchivo(archivo);
  }

  protected leerEjemplo({ id, imagen }: { id: Ejemplo['id']; imagen: string }) {
    return this.leer(imagen, id);
  }

  protected noEsperar({ lectura, foto }: Escaneo) {
    this.cancelado.next();
    const problema = 'La IA no alcanzó a leer la foto. Completa los datos a mano.';
    this.leida.emit({ lectura: { ...lectura, leyendo: false, problema }, foto });
  }

  protected cancelar() {
    this.cancelado.next();
    this.leyendo.set('');
  }

  ngOnDestroy() {
    this.cancelado.next();
  }

  private async leerArchivo(archivo: File) {
    const direccion = URL.createObjectURL(archivo);
    try {
      await this.leer(direccion);
    } finally {
      URL.revokeObjectURL(direccion);
    }
  }

  private async leer(direccion: string, ejemplo?: Ejemplo['id']) {
    if (this.ocupado()) return;
    this.error.set('');
    this.leyendo.set(direccion);
    this.enFila.set(null);
    let foto: Blob;
    try {
      foto = await achicar(direccion);
    } catch {
      this.leyendo.set('');
      this.error.set('No se pudo abrir esa imagen. Prueba con una foto en JPG o PNG.');
      return;
    }
    // Se pudo cancelar mientras se achicaba
    if (this.leyendo() !== direccion) return;
    try {
      let vueltas = 0;
      const pedido = this.servicio.leerBoleta(foto, ejemplo).pipe(
        tap((lectura) => {
          if (lectura.leyendo && ++vueltas > VUELTAS_NORMALES) this.enFila.set({ lectura, foto });
        }),
        takeUntil(this.cancelado),
      );
      const lectura = await lastValueFrom(pedido, { defaultValue: null });
      // Si sigue "leyendo" es porque se canceló
      if (lectura && !lectura.leyendo) this.leida.emit({ lectura, foto });
    } catch (error) {
      this.leyendo.set('');
      this.error.set(mensajeDeError(error));
    }
  }
}
