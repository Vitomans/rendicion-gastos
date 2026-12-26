import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ayerEnChile, DiaPipe } from '../gastos/formatos';
import { comoDireccion, dibujar, EJEMPLOS } from '../gastos/escaner/ejemplos';
import { Marca } from '../marca';
import { mensajeDeError } from '../mensaje-de-error';
import { Rol, SesionService } from '../sesion/sesion.service';

@Component({
  selector: 'app-entrada',
  imports: [Marca],
  styleUrl: './entrada.css',
  templateUrl: './entrada.html',
})
export class Entrada {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  /** La misma boleta de bencina que se puede escanear adentro */
  protected readonly boleta = comoDireccion(
    dibujar(EJEMPLOS[0], new DiaPipe().transform(ayerEnChile())),
  );
  protected readonly vencida = this.sesion.vencida;
  protected readonly entrando = signal(false);
  protected readonly error = signal('');

  protected async entrar(rol: Rol) {
    if (this.entrando()) return;
    this.entrando.set(true);
    this.error.set('');
    try {
      await this.sesion.entrar(rol);
      await this.router.navigateByUrl('/gastos');
    } catch (error) {
      this.error.set(mensajeDeError(error));
    } finally {
      this.entrando.set(false);
    }
  }
}
