import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { mensajeDeError } from '../mensaje-de-error';
import { Rol, SesionService } from '../sesion/sesion.service';

@Component({
  selector: 'app-entrada',
  styleUrl: './entrada.css',
  templateUrl: './entrada.html',
})
export class Entrada {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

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
