import './pocas-entradas';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { levantarApi } from './levantar-api';

describe('Límite de entradas por visitante', () => {
  let app: INestApplication<App>;
  let conexion: Connection;

  beforeAll(async () => {
    app = await levantarApi();
    conexion = app.get<Connection>(getConnectionToken());
  });

  afterAll(async () => {
    await conexion.dropDatabase();
    await app.close();
  });

  const navegador = () => request.agent(app.getHttpServer());
  const entrar = (quien: ReturnType<typeof navegador>, ip: string, rol = 'trabajador') =>
    quien.post('/api/sesion').set('x-real-ip', ip).send({ rol });

  it('después del tope responde 429 y no crea nada, pero otro visitante puede entrar', async () => {
    await entrar(navegador(), '190.0.0.1').expect(201);
    await entrar(navegador(), '190.0.0.1').expect(201);
    const espacios = await conexion.model('Gasto').distinct('espacio');

    const respuesta = await entrar(navegador(), '190.0.0.1').expect(429);
    expect(respuesta.body.message).toContain('mañana');
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(await conexion.model('Gasto').distinct('espacio')).toHaveLength(espacios.length);

    await entrar(navegador(), '190.0.0.2').expect(201);
  });

  it('cambiar de rol no cuenta como otra entrada', async () => {
    const quien = navegador();
    for (const rol of ['trabajador', 'jefe', 'trabajador', 'jefe']) {
      await entrar(quien, '190.0.0.3', rol).expect(201);
    }
  });

  it('salir y volver a entrar sí cuenta: si no, los topes de la IA partirían de cero', async () => {
    const quien = navegador();
    for (let vez = 0; vez < 2; vez++) {
      await entrar(quien, '190.0.0.4').expect(201);
      await quien.delete('/api/sesion').expect(204);
    }
    await entrar(quien, '190.0.0.4').expect(429);
  });

  it('si entran varios a la vez, tampoco se pasa del tope', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 6 }, () => entrar(navegador(), '190.0.0.5')),
    );
    expect(respuestas.filter(({ status }) => status === 201)).toHaveLength(2);
    expect(respuestas.filter(({ status }) => status === 429)).toHaveLength(4);
  });
});
