import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PESO_MAXIMO } from '../src/boletas/boletas.controller';
import { FOTOS_POR_ESPACIO } from '../src/boletas/boletas.service';
import { Lector } from '../src/boletas/lector';
import { USOS_POR_VISITANTE } from '../src/ia/cuotas.service';
import { IAOcupada } from '../src/ia/ia-ocupada';
import { levantarApi } from './levantar-api';

const JPG = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.from('una foto')]);
const LEIDO = { tipo: 'boleta', proveedor: 'Kiosco', total: 5000, fecha: '2026-12-20' };
const GASTO = { ...LEIDO, categoria: 'otros' };

describe('Boletas', () => {
  let app: INestApplication<App>;
  let conexion: Connection;
  const leer = jest.fn<Promise<unknown>, []>();

  beforeAll(async () => {
    app = await levantarApi([Lector, { leer }]);
    conexion = app.get<Connection>(getConnectionToken());
  });
  beforeEach(async () => {
    leer.mockReset().mockResolvedValue(LEIDO);
    await conexion.model('Cuota').deleteMany({});
  });
  afterAll(async () => {
    await conexion.dropDatabase();
    await app.close();
  });

  async function visitante(rol: 'trabajador' | 'jefe' = 'trabajador') {
    const navegador = request.agent(app.getHttpServer());
    await navegador.post('/api/sesion').send({ rol }).expect(201);
    return navegador;
  }
  type Visitante = Awaited<ReturnType<typeof visitante>>;
  const subir = (quien: Visitante, datos = JPG) =>
    quien.post('/api/boletas').attach('foto', datos, 'boleta.jpg');
  const subirEjemplo = (quien: Visitante) => subir(quien).field('ejemplo', 'bencina');
  const usadas = async (id: RegExp) =>
    (await conexion.model('Cuota').findOne({ _id: id }).lean<{ usadas: number }>())?.usadas;

  it('lee la foto y dice qué hay que revisar', async () => {
    const { body } = await subir(await visitante()).expect(201);
    expect(body).toMatchObject({
      foto: expect.stringMatching(/^[0-9a-f]{24}$/),
      datos: { proveedor: 'Kiosco', total: 5000, categoria: null },
      dudas: { categoria: 'No se pudo leer. Complétalo.' },
      problema: null,
      leyendo: false,
    });
  });

  it('un ejemplo ya viene leído: no usa la IA ni gasta cuota', async () => {
    const { body } = await subirEjemplo(await visitante()).expect(201);
    expect(body.datos.proveedor).toMatch(/roble/i);
    expect(leer).not.toHaveBeenCalled();
    expect(await conexion.model('Cuota').countDocuments({ _id: /:lectura:/ })).toBe(0);
  });

  it('solo sube el trabajador, y solo fotos', async () => {
    await request(app.getHttpServer()).post('/api/boletas').attach('foto', JPG, 'x').expect(401);
    await subir(await visitante('jefe')).expect(403);
    const persona = await visitante();
    await persona.post('/api/boletas').expect(400);
    // Se llama .jpg, pero por dentro no lo es
    const { body } = await subir(persona, Buffer.from('<script>')).expect(400);
    expect(body.message).toBe('Sube una foto en JPG o PNG.');
    const pesada = await subir(persona, Buffer.concat([JPG, Buffer.alloc(PESO_MAXIMO)]));
    expect(pesada.status).toBe(413);
    expect(pesada.body.message).toBe('La foto es demasiado pesada.');
    await subir(persona).field('ejemplo', 'inventado').expect(400);
    expect(leer).not.toHaveBeenCalled();
  });

  it('si la IA falla, la foto sirve igual y se sigue a mano', async () => {
    leer.mockRejectedValueOnce(new Error('se cayó'));
    const persona = await visitante();
    const { body } = await subir(persona).expect(201);
    expect(body).toMatchObject({ datos: null, problema: expect.stringContaining('a mano') });
    const gasto = await persona.post('/api/gastos').send({ ...GASTO, foto: body.foto });
    expect(gasto.body.tieneFoto).toBe(true);
  });

  it('si la IA está ocupada, esa lectura no se descuenta', async () => {
    leer.mockRejectedValueOnce(new IAOcupada());
    const { body } = await subir(await visitante()).expect(201);
    expect(body.problema).toContain('ocupada');
    expect(await usadas(/^visitante/)).toBe(0);
    expect(await usadas(/^dia/)).toBe(0);
  });

  it('avisa si la foto no parece una boleta', async () => {
    leer.mockResolvedValueOnce({ tipo: 'otro', proveedor: null, total: null });
    const { body } = await subir(await visitante()).expect(201);
    expect(body.problema).toContain('No encontramos una boleta');
  });

  it('cada visitante tiene un tope, aunque mande todas las fotos a la vez', async () => {
    const persona = await visitante();
    const respuestas = await Promise.all(
      Array.from({ length: USOS_POR_VISITANTE.lectura + 2 }, () => subir(persona)),
    );
    const leidas = respuestas.filter((r) => r.body.problema === null);
    expect(leidas).toHaveLength(USOS_POR_VISITANTE.lectura);
    expect(leer).toHaveBeenCalledTimes(USOS_POR_VISITANTE.lectura);
    // Los ejemplos siguen funcionando
    expect((await subirEjemplo(persona)).body.problema).toBeNull();
  });

  it('entre todos los visitantes también hay un tope diario', async () => {
    const [uno, dos] = [await visitante(), await visitante()];
    for (let i = 0; i < 4; i++) {
      await subir(uno);
      await subir(dos);
    }
    // En los tests el tope son 8 al día
    const { body } = await subir(uno).expect(201);
    expect(body.problema).toContain('de hoy');
    expect(leer).toHaveBeenCalledTimes(8);
    expect(await usadas(/^dia/)).toBe(8);
  });

  it('hay un tope de fotos por visitante', async () => {
    const persona = await visitante();
    for (let i = 0; i < FOTOS_POR_ESPACIO; i++) await subirEjemplo(persona).expect(201);
    await subirEjemplo(persona).expect(409);
  });

  describe('la foto del gasto', () => {
    /** Si queda algo de esa foto: lo que se sabe de ella o la imagen misma */
    const quedan = async (foto: string) =>
      (await conexion.model('Foto').exists({ _id: foto })) !== null ||
      (await conexion.model('Archivo').exists({ _id: new RegExp(`${foto}$`) })) !== null;

    async function crearConFoto(persona: Visitante) {
      const { foto } = (await subir(persona).expect(201)).body as { foto: string };
      const { body } = await persona
        .post('/api/gastos')
        .send({ ...GASTO, foto })
        .expect(201);
      return { foto, id: (body as { id: string }).id };
    }

    it('la ve su dueño siempre y el jefe cuando el gasto se envió', async () => {
      const persona = await visitante();
      const { id } = await crearConFoto(persona);
      const respuesta = await persona.get(`/api/gastos/${id}/foto`).expect(200);
      expect(respuesta.headers['content-type']).toBe('image/jpeg');
      expect(respuesta.headers['x-content-type-options']).toBe('nosniff');
      expect(respuesta.body).toEqual(JPG);

      await persona.post('/api/sesion').send({ rol: 'jefe' });
      await persona.get(`/api/gastos/${id}/foto`).expect(404);
      await persona.post('/api/sesion').send({ rol: 'trabajador' });
      await persona.post(`/api/gastos/${id}/enviar`).expect(200);
      await persona.post('/api/sesion').send({ rol: 'jefe' });
      await persona.get(`/api/gastos/${id}/foto`).expect(200);
      await (await visitante('jefe')).get(`/api/gastos/${id}/foto`).expect(404);
    });

    it('sirve para un solo gasto, y no se puede usar la de otro visitante', async () => {
      const persona = await visitante();
      const { foto } = await crearConFoto(persona);
      const conEsaFoto = { ...GASTO, foto };
      await persona.post('/api/gastos').send(conEsaFoto).expect(409);
      const nueva = (await subir(persona)).body as { foto: string };
      const otro = await visitante();
      await otro
        .post('/api/gastos')
        .send({ ...GASTO, foto: nueva.foto })
        .expect(409);
      await persona
        .post('/api/gastos')
        .send({ ...GASTO, foto: 'x' })
        .expect(400);
    });

    it('sigue ahí al editar, y se borra con el gasto', async () => {
      const persona = await visitante();
      const { id, foto } = await crearConFoto(persona);
      await persona.put(`/api/gastos/${id}`).send(GASTO).expect(200);
      await persona.get(`/api/gastos/${id}/foto`).expect(200);
      expect(await quedan(foto)).toBe(true);
      await persona.delete(`/api/gastos/${id}`).expect(204);
      expect(await quedan(foto)).toBe(false);
    });

    it('un gasto escrito a mano no tiene foto', async () => {
      const persona = await visitante();
      const { body } = await persona.post('/api/gastos').send(GASTO).expect(201);
      expect(body.tieneFoto).toBe(false);
      await persona.get(`/api/gastos/${body.id}/foto`).expect(404);
    });

    it('al salir se borran todas las fotos', async () => {
      const persona = await visitante();
      const { foto } = await crearConFoto(persona);
      await persona.delete('/api/sesion').expect(204);
      expect(await quedan(foto)).toBe(false);
    });
  });
});
