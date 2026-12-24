import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { SesionService } from './sesion.service';

// Solo deciden qué pantalla mostrar. La seguridad está en la API, que revisa cada pedido.

const irA = (ruta: string) => new RedirectCommand(inject(Router).parseUrl(ruta));

export const conSesion: CanActivateFn = async () => {
  const entrada = irA('/');
  return (await inject(SesionService).cargar()) ? true : entrada;
};

export const sinSesion: CanActivateFn = async () => {
  const gastos = irA('/gastos');
  return (await inject(SesionService).cargar()) ? gastos : true;
};

export const soloTrabajador: CanActivateFn = async () => {
  const gastos = irA('/gastos');
  return (await inject(SesionService).cargar())?.rol === 'trabajador' ? true : gastos;
};
