import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Connection } from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/configurar-app';

// Usa la API completa y un MongoDB de verdad (el de Docker, o el del CI)
describe('GET /api/salud', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('responde que la base de datos está conectada', async () => {
    const respuesta = await request(app.getHttpServer()).get('/api/salud').expect(200);
    expect(respuesta.body).toEqual({ estado: 'ok', baseDeDatos: 'conectada' });
  });

  it('responde 503 si se corta la conexión', async () => {
    await app.get<Connection>(getConnectionToken()).close();
    const respuesta = await request(app.getHttpServer()).get('/api/salud').expect(503);
    expect(respuesta.body).toEqual({ estado: 'error', baseDeDatos: 'sin conexión' });
  });
});
