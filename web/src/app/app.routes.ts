import { Routes } from '@angular/router';
import { Entrada } from './entrada/entrada';
import { conSesion, sinSesion, soloTrabajador } from './sesion/guardias';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Cuadra · Rendición de gastos con IA',
    component: Entrada,
    canActivate: [sinSesion],
  },
  {
    path: 'gastos',
    canActivate: [conSesion],
    children: [
      {
        path: '',
        title: 'Gastos · Cuadra',
        loadComponent: () => import('./gastos/lista/lista').then((m) => m.Lista),
      },
      {
        path: 'nuevo',
        title: 'Nuevo gasto · Cuadra',
        canActivate: [soloTrabajador],
        loadComponent: () => import('./gastos/nuevo/nuevo').then((m) => m.Nuevo),
      },
      {
        path: 'importar',
        title: 'Importar desde Excel · Cuadra',
        canActivate: [soloTrabajador],
        loadComponent: () => import('./gastos/importar/importar').then((m) => m.Importar),
      },
      {
        path: ':id',
        title: 'Gasto · Cuadra',
        loadComponent: () => import('./gastos/detalle/detalle').then((m) => m.Detalle),
      },
      {
        path: ':id/editar',
        title: 'Editar gasto · Cuadra',
        canActivate: [soloTrabajador],
        loadComponent: () => import('./gastos/formulario/formulario').then((m) => m.Formulario),
      },
    ],
  },
  {
    path: 'reportes',
    title: 'Reportes · Cuadra',
    canActivate: [conSesion],
    loadComponent: () => import('./reportes/reportes').then((m) => m.Reportes),
  },
  {
    path: 'avisos',
    title: 'Avisos · Cuadra',
    canActivate: [conSesion],
    loadComponent: () => import('./avisos/avisos').then((m) => m.Avisos),
  },
  {
    path: 'conectar',
    title: 'Conectar tu asistente · Cuadra',
    canActivate: [conSesion],
    loadComponent: () => import('./conectar/conectar').then((m) => m.Conectar),
  },
  { path: '**', redirectTo: '' },
];
