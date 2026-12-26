import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { Fila } from '../src/boletas/fila';
import { LecturasService } from '../src/boletas/lecturas.service';
import { Lector } from '../src/boletas/lector';
import { IAOcupada } from '../src/ia/ia-ocupada';
import { levantarApi } from './levantar-api';

// La fila es de mentira: aquí se prueba qué hace la API con ella.
// S3, SQS y la Lambda se prueban juntos en aws/probar.mjs.

const JPG = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.from('una foto')]);
const LEIDO = { tipo: 'boleta', proveedor: 'Kiosco', total: 5000, fecha: '2026-12-20' };

describe('Boletas con fila', () => {
  let app: INestApplication<App>;
  let conexion: Connection;
  let lecturas: LecturasService;
  const leer = jest.fn<Promise<unknown>, []>();
  const poner = jest.fn<Promise<void>, [string]>();

  beforeAll(async () => {
    app = await levantarApi([Lector, { leer }], [Fila, { poner }]);
    conexion = app.get<Connection>(getConnectionToken());
    lecturas = app.get(LecturasService);
  });
  beforeEach(async () => {
    leer.mockReset().mockResolvedValue(LEIDO);
    poner.mockReset().mockResolvedValue();
    await conexion.model('Cuota').deleteMany({});
  });
  afterAll(async () => {
    await conexion.dropDatabase();
    await app.close();
  });

  async function visitante() {
    const navegador = request.agent(app.getHttpServer());
    await navegador.post('/api/sesion').send({ rol: 'trabajador' }).expect(201);
    return navegador;
  }
  type Visitante = Awaited<ReturnType<typeof visitante>>;
  async function subir(quien: Visitante) {
    const { body } = await quien.post('/api/boletas').attach('foto', JPG, 'boleta.jpg').expect(201);
    return body as { foto: string; leyendo: boolean; problema: string | null };
  }
  const ver = async (quien: Visitante, foto: string) =>
    (await quien.get(`/api/boletas/${foto}`).expect(200)).body as Record<string, unknown>;
  const usadas = async () =>
    (
      await conexion
        .model('Cuota')
        .find({ _id: /:lectura:/ })
        .lean<{ usadas: number }[]>()
    ).map((c) => c.usadas);

  it('la foto espera en la fila, y cuando le toca aparece lo que se leyó', async () => {
    const persona = await visitante();
    const { foto, leyendo } = await subir(persona);
    expect(leyendo).toBe(true);
    expect(poner).toHaveBeenCalledWith(foto);
    expect(leer).not.toHaveBeenCalled();
    expect(await ver(persona, foto)).toMatchObject({ leyendo: true, datos: null });

    expect(await lecturas.leerDeLaFila(foto, false)).toBe(true);
    expect(leer).toHaveBeenCalledWith({ datos: JPG, tipo: 'image/jpeg' });
    expect(await ver(persona, foto)).toMatchObject({
      leyendo: false,
      datos: { proveedor: 'Kiosco', total: 5000 },
      problema: null,
    });
  });

  it('un ejemplo no pasa por la fila', async () => {
    const { body } = await (
      await visitante()
    )
      .post('/api/boletas')
      .field('ejemplo', 'bencina')
      .attach('foto', JPG, 'boleta.jpg');
    expect(body.leyendo).toBe(false);
    expect(poner).not.toHaveBeenCalled();
  });

  it('si la IA está ocupada vuelve a la fila, y al último intento se rinde', async () => {
    leer.mockRejectedValue(new IAOcupada());
    const persona = await visitante();
    const { foto } = await subir(persona);
    expect(await lecturas.leerDeLaFila(foto, false)).toBe(false);
    expect(await ver(persona, foto)).toMatchObject({ leyendo: true });
    expect(await usadas()).toEqual([1, 1]);

    expect(await lecturas.leerDeLaFila(foto, true)).toBe(true);
    const { problema } = await ver(persona, foto);
    expect(problema).toContain('ocupada');
    // Esa lectura no se descuenta
    expect(await usadas()).toEqual([0, 0]);
  });

  it('un mensaje repetido no vuelve a gastar IA', async () => {
    const { foto } = await subir(await visitante());
    await lecturas.leerDeLaFila(foto, false);
    expect(await lecturas.leerDeLaFila(foto, false)).toBe(true);
    expect(leer).toHaveBeenCalledTimes(1);
  });

  it('si el visitante salió, no se lee nada', async () => {
    const persona = await visitante();
    const { foto } = await subir(persona);
    await persona.delete('/api/sesion').expect(204);
    expect(await lecturas.leerDeLaFila(foto, false)).toBe(true);
    expect(leer).not.toHaveBeenCalled();
  });

  it('si la fila no responde, se sigue a mano y la lectura no se descuenta', async () => {
    poner.mockRejectedValueOnce(new Error('AWS no responde'));
    const { leyendo, problema } = await subir(await visitante());
    expect(leyendo).toBe(false);
    expect(problema).toContain('a mano');
    expect(await usadas()).toEqual([0, 0]);
  });

  it('sin cupo no entra a la fila', async () => {
    const persona = await visitante();
    for (let i = 0; i < 5; i++) await subir(persona);
    const { leyendo, problema } = await subir(persona);
    expect(leyendo).toBe(false);
    expect(problema).toContain('Ya usaste');
    expect(poner).toHaveBeenCalledTimes(5);
  });

  it('nadie más puede ver cómo va una foto', async () => {
    const { foto } = await subir(await visitante());
    const otro = await visitante();
    await otro.get(`/api/boletas/${foto}`).expect(404);
    await otro.get('/api/boletas/x').expect(400);
    await request(app.getHttpServer()).get(`/api/boletas/${foto}`).expect(401);
  });
});
