import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/configurar-app';

/** Levanta la API completa, con los índices de MongoDB ya creados. */
export async function levantarApi(): Promise<INestApplication<App>> {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = modulo.createNestApplication<INestApplication<App>>();
  configurarApp(app);
  await app.init();
  const conexion = app.get<Connection>(getConnectionToken());
  await Promise.all(Object.values(conexion.models).map((modelo) => modelo.init()));
  return app;
}
