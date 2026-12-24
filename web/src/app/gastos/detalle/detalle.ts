import { httpResource } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../mensaje-de-error';
import { DiaPipe, MomentoPipe, PesosPipe, RutPipe } from '../formatos';
import { ACCIONES, CATEGORIAS, ESTADOS, Gasto, TIPOS } from '../gasto';
import { GastosService } from '../gastos.service';

@Component({
  selector: 'app-detalle',
  imports: [RouterLink, DiaPipe, MomentoPipe, PesosPipe, RutPipe],
  styleUrl: './detalle.css',
  templateUrl: './detalle.html',
})
export class Detalle {
  private readonly servicio = inject(GastosService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly botonBorrar = viewChild<ElementRef<HTMLElement>>('botonBorrar');
  private readonly botonCancelar = viewChild<ElementRef<HTMLElement>>('botonCancelar');

  readonly id = input.required<string>();
  protected readonly gasto = httpResource<Gasto>(() => `/api/gastos/${this.id()}`);

  protected readonly acciones = ACCIONES;
  protected readonly categorias = CATEGORIAS;
  protected readonly estados = ESTADOS;
  protected readonly tipos = TIPOS;

  protected readonly confirmando = signal(false);
  protected readonly borrando = signal(false);
  protected readonly errorAlBorrar = signal('');
  protected readonly errorAlCargar = computed(() => {
    const error = this.gasto.error();
    return error ? mensajeDeError(error) : '';
  });

  // Los botones se reemplazan unos por otros: sin mover el foco, quien usa teclado perdería su lugar
  protected confirmar() {
    this.confirmando.set(true);
    this.despues(() => this.botonCancelar()?.nativeElement.focus());
  }

  protected cancelar() {
    this.confirmando.set(false);
    this.despues(() => this.botonBorrar()?.nativeElement.focus());
  }

  private despues(accion: () => void) {
    afterNextRender(accion, { injector: this.injector });
  }

  protected async borrar() {
    if (this.borrando()) return;
    this.borrando.set(true);
    this.errorAlBorrar.set('');
    try {
      await firstValueFrom(this.servicio.borrar(this.id()));
      await this.router.navigateByUrl('/gastos');
    } catch (error) {
      this.errorAlBorrar.set(mensajeDeError(error));
    } finally {
      this.borrando.set(false);
    }
  }
}
