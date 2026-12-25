import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { readSheet } from 'read-excel-file/universal';
import request from 'supertest';
import type { App } from 'supertest/types';
import { MAXIMO_POR_ESPACIO } from '../src/gastos/gastos.service';
import { PESO_MAXIMO } from '../src/planillas/planillas.controller';
import { levantarApi } from './levantar-api';

describe('Planillas', () => {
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

  async function visitante(rol: 'trabajador' | 'jefe' = 'trabajador') {
    const navegador = request.agent(app.getHttpServer());
    await navegador.post('/api/sesion').send({ rol }).expect(201);
    return navegador;
  }
  type Visitante = Awaited<ReturnType<typeof visitante>>;

  const descargar = async (quien: Visitante, cual: string) =>
    (await quien.get(`/api/planillas/${cual}`).responseType('blob').expect(200)).body as Buffer;
  const subir = (quien: Visitante, paso: string, archivo: Buffer) =>
    quien.post(`/api/planillas/${paso}`).attach('archivo', archivo, 'gastos.xlsx');
  const cuantos = async (quien: Visitante) =>
    (await quien.get('/api/gastos')).body.length as number;

  it('muestra una vista previa sin guardar nada', async () => {
    const persona = await visitante();
    const antes = await cuantos(persona);
    const { body } = await subir(persona, 'revisar', await descargar(persona, 'ejemplo'));
    const resumen = body.map((f: { fila: number; errores: string[]; avisos: object[] }) => [
      f.fila,
      f.errores.length,
      f.avisos.length,
    ]);
    // La fila 6 está repetida, la 7 tiene un error y la 8 tiene dos
    expect(resumen).toEqual([
      [2, 0, 0],
      [3, 0, 0],
      [4, 0, 0],
      [5, 0, 0],
      [6, 0, 1],
      [7, 1, 0],
      [8, 2, 0],
    ]);
    expect(body[4].avisos[0].regla).toBe('repetido');
    expect(await cuantos(persona)).toBe(antes);
  });

  it('guarda como borradores solo las filas elegidas', async () => {
    const persona = await visitante();
    const antes = await cuantos(persona);
    const archivo = await descargar(persona, 'ejemplo');
    await subir(persona, 'importar', archivo).field('filas', '2,4,4').expect(201, { guardados: 2 });
    expect(await cuantos(persona)).toBe(antes + 2);
    const { body } = await persona.get('/api/gastos?estado=borrador');
    expect(body).toContainEqual(
      expect.objectContaining({
        proveedor: 'Librería Hoja Nueva',
        autor: { id: 'camila', nombre: 'Camila Soto' },
        permisos: { editar: true, borrar: true, enviar: true, revisar: false },
      }),
    );
    // La segunda vez, esas filas salen repetidas
    const otra = await subir(persona, 'revisar', archivo);
    expect(otra.body[0].avisos[0].regla).toBe('repetido');
  });

  it('no guarda una fila con errores ni una que no existe, y no deja nada a medias', async () => {
    const persona = await visitante();
    const antes = await cuantos(persona);
    const archivo = await descargar(persona, 'ejemplo');
    for (const filas of ['2,7', '2,99', '', 'todas']) {
      await subir(persona, 'importar', archivo).field('filas', filas).expect(400);
    }
    expect(await cuantos(persona)).toBe(antes);
  });

  it('respeta el tope de gastos', async () => {
    const persona = await visitante();
    const archivo = await descargar(persona, 'ejemplo');
    const [{ id }] = (await persona.get('/api/gastos')).body;
    const Gasto = conexion.model('Gasto');
    const { _id, ...copia } = (await Gasto.findById(id).lean<Record<string, unknown>>())!;
    const espacio = copia.espacio;
    const faltan = MAXIMO_POR_ESPACIO - (await Gasto.countDocuments({ espacio })) - 1;
    await Gasto.insertMany(Array.from({ length: faltan }, () => ({ ...copia })));
    await subir(persona, 'importar', archivo).field('filas', '2,3').expect(409);
    await subir(persona, 'importar', archivo).field('filas', '2').expect(201);
  });

  it('solo importa el trabajador, y solo planillas', async () => {
    const archivo = Buffer.from('hola');
    await request(app.getHttpServer()).post('/api/planillas/revisar').expect(401);
    await subir(await visitante('jefe'), 'revisar', archivo).expect(403);
    await subir(await visitante('jefe'), 'importar', archivo).expect(403);
    const persona = await visitante();
    await persona.post('/api/planillas/revisar').expect(400);
    const { body } = await subir(persona, 'revisar', archivo).expect(400);
    expect(body.message).toContain('No se pudo abrir');
    const pesada = await subir(persona, 'revisar', Buffer.alloc(PESO_MAXIMO + 1)).expect(413);
    expect(pesada.body.message).toBe('La planilla es demasiado pesada.');
  });

  it('cada uno descarga solo lo que puede ver, con los filtros de la lista', async () => {
    const personas = async (quien: Visitante, filtros = '') => {
      const [, ...filas] = await readSheet(await descargar(quien, `gastos${filtros}`));
      return new Set(filas.map((fila) => fila[8]));
    };
    expect(await personas(await visitante())).toEqual(new Set(['Camila Soto']));
    const jefe = await visitante('jefe');
    expect((await personas(jefe)).size).toBe(3);
    expect(await personas(jefe, '?mes=2020-01')).toEqual(new Set());
    await jefe.get('/api/planillas/gastos?mes=2026-13').expect(400);
  });
});
