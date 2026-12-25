import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { type Connection, Types } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { diaEnChile, restarDias, semanaAnterior } from '../src/gastos/fechas';
import { levantarApi } from './levantar-api';

interface Aviso {
  tipo: string;
  titulo: string;
  ejemplo: boolean;
  leido: boolean;
  gastos: { id: string; estado: string }[];
}

const HOY = diaEnChile(new Date());
const { desde, hasta } = semanaAnterior(HOY);

describe('Avisos y automatizaciones', () => {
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

  /** Entra y dice también cuál es su espacio, que la API no muestra. */
  async function visitante(rol: 'trabajador' | 'jefe') {
    const navegador = request.agent(app.getHttpServer());
    await navegador.post('/api/sesion').send({ rol }).expect(201);
    const { espacio } = (await conexion
      .model('Sesion')
      .findOne({ rol })
      .sort({ venceEn: -1 })
      .lean<{ espacio: Types.ObjectId }>())!;
    return { navegador, espacio: espacio.toString() };
  }

  /** Reemplaza los gastos de ejemplo por otros, con su último movimiento hace esos días. */
  async function conGastos(
    espacio: string,
    gastos: { autor: string; estado: string; hace: number; total: number; fecha?: string }[],
  ) {
    const Gasto = conexion.model('Gasto');
    await Gasto.deleteMany({ espacio });
    return Gasto.insertMany(
      gastos.map(({ autor, estado, hace, total, fecha }) => ({
        espacio,
        autor: { id: autor, nombre: autor },
        tipo: 'boleta',
        proveedor: `Negocio ${total}`,
        categoria: total > 5_000 ? 'alimentacion' : 'transporte',
        estado,
        total,
        fecha: fecha ?? HOY,
        historial: [
          // El primer movimiento es muy antiguo: lo que cuenta es el último
          { accion: 'creado', quien: autor, cuando: new Date('2026-01-01') },
          { accion: 'editado', quien: autor, cuando: `${restarDias(HOY, hace)}T15:00:00Z` },
        ],
        venceEn: new Date(Date.now() + 60_000),
      })),
    );
  }

  const n8n = {
    get: async (ruta: string) =>
      (
        await request(app.getHttpServer())
          .get(`/api/automatizaciones/${ruta}`)
          .set('Authorization', `Bearer ${process.env.CLAVE_N8N}`)
          .expect(200)
      ).body as { espacio: string; para: string }[],
    avisar: (aviso: object) =>
      request(app.getHttpServer())
        .post('/api/automatizaciones/avisos')
        .set('Authorization', `Bearer ${process.env.CLAVE_N8N}`)
        .send(aviso),
  };
  const de = (datos: { espacio: string }[], espacio: string) =>
    datos.filter((d) => d.espacio === espacio);
  const avisosDe = async ({ navegador }: Awaited<ReturnType<typeof visitante>>) =>
    (await navegador.get('/api/avisos').expect(200)).body as Aviso[];

  describe('los de cada persona', () => {
    it('cada rol parte con sus dos ejemplos', async () => {
      const persona = await visitante('jefe');
      const delJefe = await avisosDe(persona);
      expect(delJefe.map((a) => a.tipo).sort()).toEqual(['pendientes', 'semana']);
      expect(delJefe.every((a) => a.ejemplo && !a.leido)).toBe(true);
      expect(delJefe.find((a) => a.tipo === 'pendientes')!.gastos).toHaveLength(4);

      await persona.navegador.post('/api/avisos/leidos').expect(204);
      expect((await avisosDe(persona)).every((a) => a.leido)).toBe(true);
      // Los del trabajador siguen sin leer
      await persona.navegador.post('/api/sesion').send({ rol: 'trabajador' }).expect(201);
      const delTrabajador = await avisosDe(persona);
      expect(delTrabajador).toHaveLength(2);
      expect(delTrabajador.some((a) => a.leido)).toBe(false);
    });

    it('muestra cómo está hoy cada gasto', async () => {
      const persona = await visitante('jefe');
      const pendientes = async () =>
        (await avisosDe(persona)).find((a) => a.tipo === 'pendientes')!.gastos;
      const [{ id, estado }] = await pendientes();
      expect(estado).toBe('enviado');
      await persona.navegador.post(`/api/gastos/${id}/aprobar`).expect(200);
      expect((await pendientes()).find((g) => g.id === id)!.estado).toBe('aprobado');
    });

    it('al salir se borran', async () => {
      const { navegador, espacio } = await visitante('jefe');
      await navegador.delete('/api/sesion').expect(204);
      expect(await conexion.model('AvisoAutomatico').countDocuments({ espacio })).toBe(0);
    });

    it('piden sesión', async () => {
      await request(app.getHttpServer()).get('/api/avisos').expect(401);
      await request(app.getHttpServer()).post('/api/avisos/leidos').expect(401);
    });
  });

  describe('lo que usa n8n', () => {
    it('no se abre sin la clave, tampoco con una sesión', async () => {
      const { navegador } = await visitante('jefe');
      await navegador.get('/api/automatizaciones/semana').expect(401);
      await navegador
        .get('/api/automatizaciones/pendientes?dias=3')
        .set('Authorization', 'Bearer otra')
        .expect(401);
      await navegador.post('/api/automatizaciones/avisos').send({}).expect(401);
    });

    it('junta lo que espera a cada uno, desde su último movimiento', async () => {
      const { espacio } = await visitante('jefe');
      const [, tres, cinco, rechazado] = await conGastos(espacio, [
        { autor: 'diego', estado: 'enviado', hace: 2, total: 1_000 },
        { autor: 'camila', estado: 'enviado', hace: 3, total: 2_000 },
        { autor: 'diego', estado: 'enviado', hace: 5, total: 4_000 },
        { autor: 'camila', estado: 'rechazado', hace: 3, total: 8_000 },
        { autor: 'camila', estado: 'borrador', hace: 0, total: 16_000 },
        { autor: 'diego', estado: 'borrador', hace: 9, total: 32_000 },
        { autor: 'diego', estado: 'aprobado', hace: 9, total: 64_000 },
      ]);
      const pendientes = de(await n8n.get('pendientes?dias=3'), espacio);
      expect(pendientes).toHaveLength(2);
      expect(pendientes).toEqual(
        expect.arrayContaining([
          // Primero el que lleva más días
          { espacio, para: 'jefe', cantidad: 2, total: 6_000, gastos: [cinco.id, tres.id] },
          { espacio, para: 'trabajador', cantidad: 1, total: 8_000, gastos: [rechazado.id] },
        ]),
      );
      expect(de(await n8n.get('pendientes?dias=10'), espacio)).toEqual([]);
    });

    it('resume la última semana completa', async () => {
      const { espacio } = await visitante('jefe');
      const enLaSemana = { autor: 'diego', hace: 0 };
      await conGastos(espacio, [
        { ...enLaSemana, estado: 'enviado', total: 1_000, fecha: desde },
        { ...enLaSemana, estado: 'aprobado', total: 2_000, fecha: hasta },
        { autor: 'camila', hace: 0, estado: 'aprobado', total: 8_000, fecha: hasta },
        { ...enLaSemana, estado: 'rechazado', total: 90_000, fecha: hasta },
        { ...enLaSemana, estado: 'borrador', total: 90_000, fecha: hasta },
        { ...enLaSemana, estado: 'aprobado', total: 90_000, fecha: restarDias(desde, 1) },
        { ...enLaSemana, estado: 'aprobado', total: 90_000, fecha: restarDias(hasta, -1) },
      ]);
      const semana = de(await n8n.get('semana'), espacio);
      const comun = { espacio, desde, hasta, mayor: 'Alimentación' };
      expect(semana).toHaveLength(2);
      expect(semana).toEqual(
        expect.arrayContaining([
          { ...comun, para: 'jefe', cantidad: 3, total: 11_000, porRevisar: 1_000 },
          { ...comun, para: 'trabajador', cantidad: 1, total: 8_000, porRevisar: 0 },
        ]),
      );
    });

    it('guarda un aviso una sola vez, aunque n8n corra dos veces a la vez', async () => {
      const persona = await visitante('jefe');
      const aviso = {
        espacio: persona.espacio,
        para: 'jefe',
        tipo: 'semana',
        titulo: 'Resumen',
        texto: 'Todo en orden.',
      };
      const respuestas = await Promise.all([n8n.avisar(aviso), n8n.avisar(aviso)]);
      expect(respuestas.map((r) => r.status)).toEqual([200, 200]);
      expect(respuestas.filter((r) => r.body.creado)).toHaveLength(1);

      // Reemplazó al ejemplo de la semana, y el de pendientes sigue
      const avisos = await avisosDe(persona);
      expect(avisos.map((a) => [a.tipo, a.ejemplo])).toEqual([
        ['semana', false],
        ['pendientes', true],
      ]);
    });

    it('no guarda nada si el visitante ya se fue, y revisa los datos', async () => {
      const aviso = {
        espacio: new Types.ObjectId().toString(),
        para: 'jefe',
        tipo: 'semana',
        titulo: 'Resumen',
        texto: 'Hola',
      };
      const respuesta = await n8n.avisar(aviso).expect(200);
      expect(respuesta.body).toEqual({ creado: false });
      await n8n.avisar({ ...aviso, espacio: 'todos' }).expect(400);
      await n8n.avisar({ ...aviso, texto: '' }).expect(400);
      await request(app.getHttpServer())
        .get('/api/automatizaciones/pendientes?dias=0')
        .set('Authorization', `Bearer ${process.env.CLAVE_N8N}`)
        .expect(400);
    });
  });
});
