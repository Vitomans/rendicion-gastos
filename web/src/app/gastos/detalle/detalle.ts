import { HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { mensajeDeError } from '../../mensaje-de-error';
import { Foto } from '../foto';
import { DiaPipe, MomentoPipe, PesosPipe, RutPipe } from '../formatos';
import { ACCIONES, CATEGORIAS, ESTADOS, Gasto, TIPOS } from '../gasto';
import { GastosService } from '../gastos.service';

@Component({
  selector: 'app-detalle',
  imports: [Foto, RouterLink, DiaPipe, MomentoPipe, PesosPipe, RutPipe],
  styleUrl: './detalle.css',
  templateUrl: './detalle.html',
})
export class Detalle {
  private readonly servicio = inject(GastosService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly pantalla = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly id = input.required<string>();
  protected readonly gasto = httpResource<Gasto>(() => `/api/gastos/${this.id()}`);

  protected readonly acciones = ACCIONES;
  protected readonly categorias = CATEGORIAS;
  protected readonly estados = ESTADOS;
  protected readonly tipos = TIPOS;

  /** Borrar y rechazar tienen un segundo paso, para no hacerlo sin querer. */
  protected readonly paso = this.porGasto<'elegir' | 'borrar' | 'rechazar'>('elegir');
  protected readonly motivo = this.porGasto('');
  protected readonly faltaMotivo = this.porGasto(false);
  protected readonly ocupado = signal(false);
  protected readonly mensaje = this.porGasto('');
  protected readonly error = this.porGasto('');
  protected readonly errorAlCargar = computed(() => {
    const error = this.gasto.error();
    return error ? mensajeDeError(error) : '';
  });

  /** El motivo del rechazo, solo mientras el gasto sigue rechazado. */
  protected readonly motivoDelRechazo = computed(() => {
    if (!this.gasto.hasValue() || this.gasto.value().estado !== 'rechazado') return null;
    return this.gasto.value().historial.at(-1)?.motivo ?? null;
  });

  protected irA(paso: 'elegir' | 'borrar' | 'rechazar', foco: string) {
    this.paso.set(paso);
    this.faltaMotivo.set(false);
    this.enfocar(foco);
  }

  protected enviar() {
    return this.cambiar(this.servicio.enviar(this.id()), 'Enviado. Ahora lo revisa el jefe.');
  }

  protected aprobar() {
    return this.cambiar(this.servicio.aprobar(this.id()), 'Gasto aprobado.');
  }

  protected async rechazar(evento: Event) {
    evento.preventDefault();
    const motivo = this.motivo().trim();
    if (!motivo) {
      this.faltaMotivo.set(true);
      this.enfocar('#motivo');
      return;
    }
    await this.cambiar(this.servicio.rechazar(this.id(), motivo), 'Gasto rechazado.');
  }

  protected borrar() {
    return this.hacer(async () => {
      await firstValueFrom(this.servicio.borrar(this.id()));
      await this.router.navigateByUrl('/gastos');
    });
  }

  private cambiar(pedido: Observable<Gasto>, mensaje: string) {
    return this.hacer(async () => {
      this.gasto.set(await firstValueFrom(pedido));
      this.mensaje.set(mensaje);
      this.irA('elegir', 'h1');
    });
  }

  private async hacer(accion: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    this.mensaje.set('');
    try {
      await accion();
    } catch (error) {
      this.error.set(mensajeDeError(error));
      // 409: el gasto cambió mientras se miraba. Se muestra cómo quedó.
      if (error instanceof HttpErrorResponse && error.status === 409) this.gasto.reload();
    } finally {
      this.ocupado.set(false);
    }
  }

  /** Un valor que vuelve al inicio al pasar a otro gasto: Angular reutiliza esta misma pantalla. */
  private porGasto<T>(inicial: T) {
    return linkedSignal({ source: this.id, computation: () => inicial });
  }

  /** Los botones se reemplazan unos por otros: sin mover el foco, quien usa teclado perdería su lugar. */
  private enfocar(selector: string) {
    afterNextRender(
      () => this.pantalla.nativeElement.querySelector<HTMLElement>(selector)?.focus(),
      { injector: this.injector },
    );
  }
}
