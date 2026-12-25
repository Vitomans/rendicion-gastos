import type { INestApplication, InjectionToken } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/configurar-app';

/** Levanta la API completa, con los índices de MongoDB ya creados. Se puede cambiar una pieza por otra. */
export async function levantarApi(
  cambio?: [pieza: InjectionToken, otra: object],
): Promise<INestApplication<App>> {
  const armado = Test.createTestingModule({ imports: [AppModule] });
  if (cambio) armado.overrideProvider(cambio[0]).useValue(cambio[1]);
  const modulo = await armado.compile();
  const app = modulo.createNestApplication<INestApplication<App>>();
  configurarApp(app);
  await app.init();
  const conexion = app.get<Connection>(getConnectionToken());
  await Promise.all(Object.values(conexion.models).map((modelo) => modelo.init()));
  return app;
}
