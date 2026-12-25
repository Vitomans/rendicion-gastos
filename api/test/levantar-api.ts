import type { INestApplication, InjectionToken } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/configurar-app';

/** Levanta la API completa, con los índices de MongoDB ya creados. Se pueden cambiar piezas por otras. */
export async function levantarApi(
  ...cambios: [pieza: InjectionToken, otra: object][]
): Promise<INestApplication<App>> {
  const armado = Test.createTestingModule({ imports: [AppModule] });
  for (const [pieza, otra] of cambios) armado.overrideProvider(pieza).useValue(otra);
  const modulo = await armado.compile();
  const app = modulo.createNestApplication<INestApplication<App>>();
  configurarApp(app);
  await app.init();
  const conexion = app.get<Connection>(getConnectionToken());
  await Promise.all(Object.values(conexion.models).map((modelo) => modelo.init()));
  return app;
}
