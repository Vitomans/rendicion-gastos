import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { type Connection, Types } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { MAXIMO_POR_ESPACIO } from '../src/gastos/gastos.service';
import { levantarApi } from './levantar-api';

const NUEVO = {
  tipo: 'boleta',
  proveedor: 'Panadería Central',
  fecha: '2026-12-20',
  total: 4500,
  categoria: 'alimentacion',
};

interface Gasto {
  id: string;
  proveedor: string;
  estado: string;
  categoria: string;
  autor: { id: string };
  avisos: { regla: string }[];
  repetidoDe: string | null;
  permisos: { editar: boolean; borrar: boolean; enviar: boolean; revisar: boolean };
}

describe('Sesión y gastos', () => {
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

  /** Un visitante nuevo. "agent" guarda las cookies, como un navegador. */
  async function visitante(rol: 'trabajador' | 'jefe') {
    const navegador = request.agent(app.getHttpServer());
    await navegador.post('/api/sesion').send({ rol }).expect(201);
    return navegador;
  }
  type Visitante = Awaited<ReturnType<typeof visitante>>;

  const listar = async (quien: Visitante, filtros = '') =>
    (await quien.get(`/api/gastos${filtros}`).expect(200)).body as Gasto[];

  const crear = async (quien: Visitante) =>
    (await quien.post('/api/gastos').send(NUEVO).expect(201)).body as Gasto;

  describe('sesión', () => {
    it('sin entrar no hay usuario y los gastos responden 401', async () => {
      const sinSesion = request(app.getHttpServer());
      await sinSesion.get('/api/sesion').expect(200, { usuario: null });
      await sinSesion.get('/api/gastos').expect(401);
      await sinSesion.post('/api/gastos').send(NUEVO).expect(401);
      await sinSesion.get('/api/gastos').set('Cookie', 'sesion=inventada').expect(401);
    });

    it('la cookie no se puede leer con JavaScript ni sale hacia otros sitios', async () => {
      const respuesta = await request(app.getHttpServer())
        .post('/api/sesion')
        .send({ rol: 'jefe' });
      expect(respuesta.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/);
      expect(respuesta.body).toEqual({
        usuario: { id: 'andres', nombre: 'Andrés Rojas', rol: 'jefe' },
      });
    });

    it('no acepta un rol inventado', async () => {
      const respuesta = await request(app.getHttpServer())
        .post('/api/sesion')
        .send({ rol: 'dueño' })
        .expect(400);
      expect(respuesta.body.errores).toEqual({ rol: 'elige un rol válido' });
    });

    it('en la base de datos no queda la clave de la cookie', async () => {
      const respuesta = await request(app.getHttpServer())
        .post('/api/sesion')
        .send({ rol: 'jefe' });
      const clave = /sesion=([^;]+)/.exec(respuesta.headers['set-cookie'][0])![1];
      const buscar = (_id: string) => conexion.model('Sesion').findOne({ _id });
      expect(await buscar(clave)).toBeNull();
    });

    it('una sesión vencida no sirve aunque MongoDB todavía no la borre', async () => {
      const persona = await visitante('trabajador');
      const { id } = await crear(persona);
      const gasto = await conexion.model('Gasto').findById(id).lean<{ espacio: Types.ObjectId }>();
      await conexion
        .model('Sesion')
        .updateOne({ espacio: gasto!.espacio }, { venceEn: new Date(Date.now() - 1000) });
      await persona.get('/api/gastos').expect(401);
    });

    it('al cambiar de rol conserva el espacio, y la clave anterior deja de servir', async () => {
      const persona = await visitante('trabajador');
      const { id } = await crear(persona);
      await persona.post(`/api/gastos/${id}/enviar`).expect(200);
      const cambio = await persona.post('/api/sesion').send({ rol: 'jefe' }).expect(201);
      expect(cambio.body.usuario.rol).toBe('jefe');
      expect((await listar(persona)).map((g) => g.id)).toContain(id);
      const [gasto] = await conexion
        .model('Gasto')
        .find({ _id: id })
        .lean<{ espacio: unknown }[]>();
      expect(await conexion.model('Sesion').countDocuments({ espacio: gasto.espacio })).toBe(1);
    });

    it('al salir borra la sesión y los gastos', async () => {
      const persona = await visitante('trabajador');
      const { id } = await crear(persona);
      await persona.delete('/api/sesion').expect(204);
      await persona.get('/api/gastos').expect(401);
      expect(await conexion.model('Gasto').findById(id)).toBeNull();
    });
  });

  describe('quién ve qué', () => {
    it('el trabajador ve solo lo suyo y el jefe lo de todo el equipo', async () => {
      const autores = async (rol: 'trabajador' | 'jefe') =>
        new Set((await listar(await visitante(rol))).map((g) => g.autor.id));
      expect(await autores('trabajador')).toEqual(new Set(['camila']));
      expect(await autores('jefe')).toEqual(new Set(['camila', 'diego', 'valentina']));
    });

    it('un visitante no puede ver ni cambiar los gastos de otro', async () => {
      const [dueno, otro, otroJefe] = [
        await visitante('trabajador'),
        await visitante('trabajador'),
        await visitante('jefe'),
      ];
      const { id } = await crear(dueno);

      for (const extrano of [otro, otroJefe]) {
        await extrano.get(`/api/gastos/${id}`).expect(404);
        expect((await listar(extrano)).map((g) => g.id)).not.toContain(id);
      }
      await otro.put(`/api/gastos/${id}`).send(NUEVO).expect(404);
      await otro.delete(`/api/gastos/${id}`).expect(404);
      await dueno.get(`/api/gastos/${id}`).expect(200);
    });

    it('el trabajador no puede ver un gasto de un compañero de su mismo espacio', async () => {
      const persona = await visitante('jefe');
      const deDiego = (await listar(persona)).find((g) => g.autor.id === 'diego')!;
      await persona.get(`/api/gastos/${deDiego.id}`).expect(200);
      await persona.post('/api/sesion').send({ rol: 'trabajador' }).expect(201);
      await persona.get(`/api/gastos/${deDiego.id}`).expect(404);
    });

    it('el jefe no puede crear, editar ni borrar', async () => {
      const jefe = await visitante('jefe');
      const [{ id }] = await listar(jefe);
      await jefe.post('/api/gastos').send(NUEVO).expect(403);
      await jefe.put(`/api/gastos/${id}`).send(NUEVO).expect(403);
      await jefe.delete(`/api/gastos/${id}`).expect(403);
    });
  });

  describe('gastos', () => {
    let persona: Visitante;
    beforeEach(async () => {
      persona = await visitante('trabajador');
    });

    it('crea un borrador a nombre de quien entró, aunque pidan otra cosa', async () => {
      const trampa = { ...NUEVO, estado: 'aprobado', autor: { id: 'diego', nombre: 'Diego' } };
      const respuesta = await persona.post('/api/gastos').send(trampa).expect(201);
      expect(respuesta.body).toMatchObject({
        ...NUEVO,
        rut: null,
        estado: 'borrador',
        autor: { id: 'camila', nombre: 'Camila Soto' },
        historial: [{ accion: 'creado', quien: 'Camila Soto' }],
        permisos: { editar: true, borrar: true, enviar: true, revisar: false },
      });
      expect(respuesta.body).not.toHaveProperty('espacio');
    });

    it('dice qué campos están mal', async () => {
      const malo = { ...NUEVO, tipo: 'factura', total: 0, rut: '123' };
      const respuesta = await persona.post('/api/gastos').send(malo).expect(400);
      expect(Object.keys(respuesta.body.errores).sort()).toEqual(['iva', 'numero', 'rut', 'total']);
    });

    it('ordena del más nuevo al más antiguo y filtra por estado y categoría', async () => {
      const fechas = (await persona.get('/api/gastos')).body.map((g: { fecha: string }) => g.fecha);
      expect(fechas).toEqual([...fechas].sort((a: string, b: string) => b.localeCompare(a)));

      const filtrados = await listar(persona, '?estado=borrador&categoria=transporte');
      expect(filtrados.map((g) => g.proveedor)).toEqual(['Taxi Cordillera']);
    });

    it('no acepta filtros inventados', async () => {
      await persona.get('/api/gastos?estado=perdido').expect(400);
      await persona.get('/api/gastos?estado[$ne]=borrador').expect(200);
    });

    it('edita un borrador y lo anota en el historial', async () => {
      const { id } = await crear(persona);
      const cambios = { ...NUEVO, proveedor: 'Panadería Nueva', total: 5000 };
      const { body } = await persona.put(`/api/gastos/${id}`).send(cambios).expect(200);
      expect(body).toMatchObject(cambios);
      expect(body.historial.map((m: { accion: string }) => m.accion)).toEqual([
        'creado',
        'editado',
      ]);
    });

    it('al editar se puede dejar vacío un dato opcional', async () => {
      const { id } = await crear(persona);
      await persona
        .put(`/api/gastos/${id}`)
        .send({ ...NUEVO, numero: '77' })
        .expect(200);
      const { body } = await persona.put(`/api/gastos/${id}`).send(NUEVO).expect(200);
      expect(body.numero).toBeNull();
    });

    it('no edita ni borra un gasto que ya se envió', async () => {
      const [enviado] = await listar(persona, '?estado=enviado');
      expect(enviado.permisos).toEqual({
        editar: false,
        borrar: false,
        enviar: false,
        revisar: false,
      });
      await persona.put(`/api/gastos/${enviado.id}`).send(NUEVO).expect(409);
      await persona.delete(`/api/gastos/${enviado.id}`).expect(409);
      await persona.get(`/api/gastos/${enviado.id}`).expect(200);
    });

    it('borra un borrador', async () => {
      const { id } = await crear(persona);
      await persona.delete(`/api/gastos/${id}`).expect(204);
      await persona.get(`/api/gastos/${id}`).expect(404);
    });

    it('responde 400 a un id mal escrito y 404 a uno que no existe', async () => {
      await persona.get('/api/gastos/hola').expect(400);
      await persona.get(`/api/gastos/${new Types.ObjectId().toString()}`).expect(404);
    });

    it('no deja pasar el tope de gastos por visitante', async () => {
      const { id } = await crear(persona);
      const Gasto = conexion.model('Gasto');
      const { _id, ...copia } = (await Gasto.findById(id).lean<Record<string, unknown>>())!;
      await Gasto.insertMany(Array.from({ length: MAXIMO_POR_ESPACIO }, () => ({ ...copia })));
      await persona.post('/api/gastos').send(NUEVO).expect(409);
    });
  });

  describe('enviar y revisar', () => {
    let persona: Visitante;
    let id: string;
    const cambiarA = (rol: 'trabajador' | 'jefe') =>
      persona.post('/api/sesion').send({ rol }).expect(201);
    const accion = (nombre: string, datos: object = {}) =>
      persona.post(`/api/gastos/${id}/${nombre}`).send(datos);

    beforeEach(async () => {
      persona = await visitante('trabajador');
      ({ id } = await crear(persona));
    });

    it('el jefe no ve un borrador, ni pidiéndolo con el filtro', async () => {
      await cambiarA('jefe');
      await persona.get(`/api/gastos/${id}`).expect(404);
      expect(await listar(persona, '?estado=borrador')).toEqual([]);
      await accion('aprobar').expect(404);
    });

    it('se envía, el jefe lo aprueba y queda en el historial', async () => {
      await accion('enviar').expect(200);
      await persona.put(`/api/gastos/${id}`).send(NUEVO).expect(409);
      await accion('enviar').expect(409);

      await cambiarA('jefe');
      const { body } = await accion('aprobar').expect(200);
      expect(body.estado).toBe('aprobado');
      expect(body.historial).toMatchObject([
        { accion: 'creado', quien: 'Camila Soto' },
        { accion: 'enviado', quien: 'Camila Soto' },
        { accion: 'aprobado', quien: 'Andrés Rojas', motivo: null },
      ]);
      await accion('rechazar', { motivo: 'tarde' }).expect(409);
    });

    it('un rechazo pide motivo, y el trabajador puede corregir y enviar de nuevo', async () => {
      await accion('enviar').expect(200);
      await cambiarA('jefe');
      await accion('rechazar', { motivo: '  ' }).expect(400);
      await accion('rechazar', { motivo: 'Falta el número' }).expect(200);

      await cambiarA('trabajador');
      const rechazado = (await persona.get(`/api/gastos/${id}`).expect(200)).body;
      expect(rechazado.historial.at(-1).motivo).toBe('Falta el número');
      expect(rechazado.permisos).toMatchObject({ editar: true, enviar: false, borrar: false });

      const corregido = { ...NUEVO, numero: '55' };
      const { body } = await persona.put(`/api/gastos/${id}`).send(corregido).expect(200);
      expect(body.estado).toBe('borrador');
      expect(body.permisos).toMatchObject({ enviar: true, borrar: false });
      await persona.delete(`/api/gastos/${id}`).expect(409);
      await accion('enviar').expect(200);
    });

    it('cada rol tiene lo suyo: el trabajador no aprueba y el jefe no envía', async () => {
      await accion('enviar').expect(200);
      await accion('aprobar').expect(403);
      await accion('rechazar', { motivo: 'x' }).expect(403);
      await cambiarA('jefe');
      await accion('enviar').expect(403);
    });

    it('el jefe no puede aprobar un gasto propio', async () => {
      await accion('enviar').expect(200);
      await conexion.model('Gasto').updateOne({ _id: id }, { 'autor.id': 'andres' });
      await cambiarA('jefe');
      expect((await persona.get(`/api/gastos/${id}`)).body.permisos.revisar).toBe(false);
      await accion('aprobar').expect(409);
    });

    it('si dos aprueban y rechazan a la vez, gana solo uno', async () => {
      await accion('enviar').expect(200);
      await cambiarA('jefe');
      const respuestas = await Promise.all([
        accion('aprobar'),
        accion('rechazar', { motivo: 'no' }),
      ]);
      expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([200, 409]);
    });

    it('un jefe de otro espacio no puede aprobar', async () => {
      await accion('enviar').expect(200);
      await (await visitante('jefe')).post(`/api/gastos/${id}/aprobar`).expect(404);
    });

    it('avisa si el documento está repetido, sin mostrar el gasto de un compañero', async () => {
      const deDiego = {
        ...NUEVO,
        proveedor: 'Servicentro Ruta Sur',
        numero: '55120',
        total: 35_000,
        categoria: 'combustible',
      };
      const { body } = await persona.post('/api/gastos').send(deDiego).expect(201);
      expect(body.avisos.map((a: { regla: string }) => a.regla)).toEqual(['repetido']);
      expect(body.repetidoDe).toBeNull();

      await persona.post(`/api/gastos/${body.id}/enviar`).expect(200);
      await cambiarA('jefe');
      const paraElJefe = (await persona.get(`/api/gastos/${body.id}`)).body as Gasto;
      expect(paraElJefe.repetidoDe).toMatch(/^[0-9a-f]{24}$/);
    });

    it('en los ejemplos, el jefe encuentra avisos por revisar', async () => {
      await cambiarA('jefe');
      const conAvisos = (await listar(persona)).filter((g) => g.avisos.length);
      expect(conAvisos.map((g) => [g.proveedor, g.avisos.map((a) => a.regla)])).toEqual([
        ['Parrilla El Quincho', ['limite']],
        ['Estacionamiento Plaza Norte', ['repetido']],
        ['Estacionamiento Plaza Norte', ['repetido']],
      ]);
    });
  });

  it.each(['Sesion', 'Gasto', 'Foto', 'Cuota'])(
    'MongoDB borra solo cada %s al vencer',
    async (modelo) => {
      const indices = await conexion.model(modelo).collection.indexes();
      expect(indices).toContainEqual(
        expect.objectContaining({ key: { venceEn: 1 }, expireAfterSeconds: 0 }),
      );
    },
  );

  it('los gastos vencen junto con la sesión', async () => {
    const persona = await visitante('trabajador');
    const { id } = await crear(persona);
    const gasto = await conexion
      .model('Gasto')
      .findById(id)
      .lean<{ espacio: unknown; venceEn: Date }>();
    const sesion = await conexion
      .model('Sesion')
      .findOne({ espacio: gasto!.espacio })
      .lean<{ venceEn: Date }>();
    expect(gasto!.venceEn).toEqual(sesion!.venceEn);
  });
});
