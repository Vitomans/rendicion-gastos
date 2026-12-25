import { HttpClient } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../mensaje-de-error';
import { DiaPipe, PesosPipe } from '../formatos';
import { Aviso, CATEGORIAS, DatosGasto } from '../gasto';
import { GastosService } from '../gastos.service';

/** Una fila de la planilla, como la entendió la API */
export interface Fila {
  fila: number;
  escrito: Record<'fecha' | 'proveedor' | 'categoria' | 'total', string>;
  /** Lo que se entendió. Es null si hay errores: ahí se muestra lo escrito. */
  datos: DatosGasto | null;
  errores: string[];
  avisos: Aviso[];
}

/** Importa una planilla en dos pasos: primero muestra qué se entendió y después guarda lo elegido. */
@Component({
  selector: 'app-importar',
  imports: [DiaPipe, PesosPipe, RouterLink],
  styleUrl: './importar.css',
  templateUrl: './importar.html',
})
export class Importar {
  private readonly servicio = inject(GastosService);
  private readonly http = inject(HttpClient);
  private readonly injector = inject(Injector);
  private readonly pantalla = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly categorias = CATEGORIAS;

  /** Se manda de nuevo al guardar: la API no se queda con nada entre un paso y el otro. */
  private archivo: Blob | null = null;
  protected readonly nombre = signal('');
  protected readonly filas = signal<Fila[] | null>(null);
  protected readonly elegidas = signal<ReadonlySet<number>>(new Set());
  protected readonly guardados = signal(0);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  protected readonly conErrores = computed(
    () => (this.filas() ?? []).filter((fila) => fila.errores.length).length,
  );

  protected readonly resumen = computed(() => {
    const total = this.filas()?.length ?? 0;
    const errores = this.conErrores() ? `, ${this.conErrores()} con errores` : '';
    return `${this.nombre()}: ${total} ${total === 1 ? 'fila' : 'filas'}${errores}.`;
  });

  protected async elegir(evento: Event) {
    const campo = evento.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    // Sin esto, elegir el mismo archivo otra vez (ya corregido) no avisaría
    campo.value = '';
    if (archivo) await this.hacer(() => this.revisar(archivo, archivo.name));
  }

  protected probarEjemplo() {
    return this.hacer(async () => {
      const pedido = this.http.get('/api/planillas/ejemplo', { responseType: 'blob' });
      await this.revisar(await firstValueFrom(pedido), 'gastos-de-ejemplo.xlsx');
    });
  }

  protected marcar(fila: number, marcada: boolean) {
    const elegidas = new Set(this.elegidas());
    if (marcada) elegidas.add(fila);
    else elegidas.delete(fila);
    this.elegidas.set(elegidas);
  }

  protected guardar() {
    return this.hacer(async () => {
      const pedido = this.servicio.importar(this.archivo!, [...this.elegidas()]);
      this.guardados.set((await firstValueFrom(pedido)).guardados);
      this.enfocarTitulo();
    });
  }

  protected otra() {
    this.filas.set(null);
    this.guardados.set(0);
    this.error.set('');
    this.enfocarTitulo();
  }

  private async revisar(archivo: Blob, nombre: string) {
    const filas = await firstValueFrom(this.servicio.revisarPlanilla(archivo));
    this.archivo = archivo;
    this.nombre.set(nombre);
    this.filas.set(filas);
    // Una repetida se puede guardar igual, pero hay que marcarla a propósito
    const buenas = filas.filter(
      ({ errores, avisos }) => !errores.length && !avisos.some((a) => a.regla === 'repetido'),
    );
    this.elegidas.set(new Set(buenas.map((fila) => fila.fila)));
    this.enfocarTitulo();
  }

  private async hacer(accion: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    try {
      await accion();
    } catch (error) {
      this.error.set(mensajeDeError(error));
    } finally {
      this.ocupado.set(false);
    }
  }

  /** Al cambiar de paso, quien usa teclado o lector de pantalla parte desde el título. */
  private enfocarTitulo() {
    afterNextRender(() => this.pantalla.nativeElement.querySelector('h1')?.focus(), {
      injector: this.injector,
    });
  }
}
