import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { sesionVencida } from './sesion/sesion-vencida.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([sesionVencida])),
    // Los datos de la dirección (:id, ?estado=) llegan como input() a cada pantalla
    provideRouter(routes, withComponentInputBinding()),
  ],
};
