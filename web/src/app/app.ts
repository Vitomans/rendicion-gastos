import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AvisosService } from './avisos/avisos.service';
import { Icono } from './icono';
import { Marca } from './marca';
import { mensajeDeError } from './mensaje-de-error';
import { SesionService } from './sesion/sesion.service';

@Component({
  imports: [Icono, Marca, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly usuario = this.sesion.usuario;
  protected readonly sinLeer = inject(AvisosService).sinLeer;
  protected readonly otroRol = computed(() =>
    this.usuario()?.rol === 'jefe' ? 'trabajador' : 'jefe',
  );
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  /** Cambia entre trabajador y jefe con los mismos gastos, para probar los dos lados. */
  protected cambiarRol() {
    return this.hacer(async () => {
      await this.sesion.entrar(this.otroRol());
      await this.router.navigateByUrl('/gastos');
    });
  }

  protected salir() {
    return this.hacer(async () => {
      await this.sesion.salir();
      await this.router.navigateByUrl('/');
    });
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
}
