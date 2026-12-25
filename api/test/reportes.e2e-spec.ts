import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { type Connection, Types } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { diaEnChile, restarMeses } from '../src/gastos/fechas';
import { USOS_POR_VISITANTE } from '../src/ia/cuotas.service';
import { IAOcupada } from '../src/ia/ia-ocupada';
import { type Consulta, TODO } from '../src/reportes/consulta';
import { Traductor } from '../src/reportes/traductor';
import { levantarApi } from './levantar-api';

const ESTE_MES = diaEnChile(new Date()).slice(0, 7);
const MES_PASADO = restarMeses(ESTE_MES, 1);

/** Gastos con montos fáciles de sumar, en lugar de los de ejemplo */
const GASTOS: [string, string, string, string, number, string][] = [
  ['camila', 'Camila Soto', 'transporte', 'aprobado', 1_000, `${ESTE_MES}-01`],
  ['camila', 'Camila Soto', 'alimentacion', 'enviado', 2_000, `${ESTE_MES}-01`],
  ['camila', 'Camila Soto', 'transporte', 'borrador', 4_000, `${ESTE_MES}-01`],
  ['camila', 'Camila Soto', 'transporte', 'rechazado', 8_000, `${ESTE_MES}-01`],
  ['diego', 'Diego Fuentes', 'transporte', 'aprobado', 16_000, `${ESTE_MES}-01`],
  ['diego', 'Diego Fuentes', 'transporte', 'aprobado', 32_000, `${MES_PASADO}-28`],
];

describe('Reportes y preguntas', () => {
  let app: INestApplication<App>;
  let conexion: Connection;
  const traducir = jest.fn<Promise<Consulta | null>, [string, string]>();

  beforeAll(async () => {
    app = await levantarApi([Traductor, { traducir }]);
    conexion = app.get<Connection>(getConnectionToken());
  });
  beforeEach(async () => {
    traducir.mockReset().mockResolvedValue(TODO);
    await conexion.model('Cuota').deleteMany({});
  });
  afterAll(async () => {
    await conexion.dropDatabase();
    await app.close();
  });

  async function visitante(rol: 'trabajador' | 'jefe') {
    const navegador = request.agent(app.getHttpServer());
    await navegador.post('/api/sesion').send({ rol }).expect(201);
    // El espacio recién creado es el último
    const { espacio } = (await conexion
      .model('Sesion')
      .findOne({ rol })
      .sort({ venceEn: -1 })
      .lean<{ espacio: Types.ObjectId }>())!;
    const Gasto = conexion.model('Gasto');
    await Gasto.deleteMany({ espacio });
    await Gasto.insertMany(
      GASTOS.map(([id, nombre, categoria, estado, total, fecha]) => ({
        espacio,
        autor: { id, nombre },
        tipo: 'boleta',
        proveedor: `Negocio ${total}`,
        categoria,
        estado,
        total,
        fecha,
        venceEn: new Date(Date.now() + 60_000),
      })),
    );
    return navegador;
  }
  type Visitante = Awaited<ReturnType<typeof visitante>>;

  const preguntar = async (quien: Visitante, consulta: Partial<Consulta> | null) => {
    traducir.mockResolvedValueOnce(consulta && { ...TODO, ...consulta });
    return (await quien.post('/api/preguntas').send({ pregunta: '¿Cuánto?' }).expect(200)).body;
  };

  describe('reportes', () => {
    it('suma lo enviado y lo aprobado del mes, sin borradores ni rechazados', async () => {
      const { body } = await (await visitante('jefe')).get('/api/reportes').expect(200);
      expect(body).toMatchObject({
        mes: ESTE_MES,
        total: 19_000,
        cantidad: 3,
        aprobado: 17_000,
        porRevisar: 2_000,
        porCategoria: [
          { nombre: 'transporte', total: 17_000, cantidad: 2 },
          { nombre: 'alimentacion', total: 2_000, cantidad: 1 },
        ],
        porPersona: [
          { nombre: 'Diego Fuentes', total: 16_000, cantidad: 1 },
          { nombre: 'Camila Soto', total: 3_000, cantidad: 2 },
        ],
      });
      expect(body.porMes).toHaveLength(6);
      expect(body.porMes.slice(-2)).toEqual([
        { nombre: MES_PASADO, total: 32_000 },
        { nombre: ESTE_MES, total: 19_000 },
      ]);
    });

    it('el trabajador solo suma lo suyo', async () => {
      const { body } = await (await visitante('trabajador')).get('/api/reportes').expect(200);
      expect(body).toMatchObject({ total: 3_000, porPersona: [{ nombre: 'Camila Soto' }] });
    });

    it('muestra otro mes, aunque esté vacío', async () => {
      const jefe = await visitante('jefe');
      const anterior = await jefe.get(`/api/reportes?mes=${MES_PASADO}`).expect(200);
      expect(anterior.body.total).toBe(32_000);
      const vacio = await jefe.get('/api/reportes?mes=2020-01').expect(200);
      expect(vacio.body).toMatchObject({ total: 0, cantidad: 0, porCategoria: [] });
      await jefe.get('/api/reportes?mes=diciembre').expect(400);
    });

    it('pide sesión', async () => {
      await request(app.getHttpServer()).get('/api/reportes').expect(401);
      await request(app.getHttpServer()).post('/api/preguntas').expect(401);
    });
  });

  describe('preguntas', () => {
    let jefe: Visitante;
    beforeEach(async () => {
      jefe = await visitante('jefe');
    });

    it.each<[string, Partial<Consulta>, string]>([
      ['total', {}, '$51.000 en 4 gastos.'],
      ['categoría', { categoria: 'alimentacion' }, '$2.000 en 1 gasto.'],
      ['estado', { estado: 'rechazado' }, '$8.000 en 1 gasto.'],
      ['persona, sin tildes ni mayúsculas', { persona: 'CAMÍLA' }, '$3.000 en 2 gastos.'],
      ['proveedor', { proveedor: 'negocio 16' }, '$16.000 en 1 gasto.'],
      ['período', { desde: `${MES_PASADO}-01`, hasta: `${MES_PASADO}-28` }, '$32.000 en 1 gasto.'],
      ['monto', { montoMinimo: 2_000, montoMaximo: 16_000 }, '$18.000 en 2 gastos.'],
      ['cantidad', { medida: 'cantidad' }, 'Son 4 gastos.'],
      ['promedio', { medida: 'promedio' }, 'En promedio, $12.750 por gasto (4 gastos).'],
      ['mayor', { medida: 'mayor' }, 'El más caro es Negocio 32000, de Diego Fuentes: $32.000.'],
      ['sin resultados', { categoria: 'otros' }, 'No hay gastos con esas condiciones.'],
      // El borrador de Camila es privado
      ['borradores', { estado: 'borrador' }, 'No hay gastos con esas condiciones.'],
    ])('calcula: %s', async (_nombre, consulta, texto) => {
      const respuesta = await preguntar(jefe, consulta);
      expect(respuesta).toMatchObject({ texto, problema: null, consulta });
    });

    it('compara, de mayor a menor', async () => {
      const { grupos } = await preguntar(jefe, { agrupar: 'persona', medida: 'cantidad' });
      // Si empatan en cantidad, va primero quien gastó más
      expect(grupos).toEqual([
        { nombre: 'Diego Fuentes', valor: 2 },
        { nombre: 'Camila Soto', valor: 2 },
      ]);
      const porMes = await preguntar(jefe, { agrupar: 'mes' });
      expect(porMes.grupos.map((g: { nombre: string }) => g.nombre)).toEqual([
        MES_PASADO,
        ESTE_MES,
      ]);
    });

    it('el trabajador no llega a los gastos de otros, pregunte lo que pregunte', async () => {
      const camila = await visitante('trabajador');
      expect((await preguntar(camila, {})).texto).toBe('$3.000 en 2 gastos.');
      const { texto, problema } = await preguntar(camila, { persona: 'Diego' });
      expect(texto).toBeNull();
      expect(problema).toContain('No encontramos "Diego"');
      const mayor = await preguntar(camila, { medida: 'mayor' });
      expect(mayor.texto).toBe('El más caro es Negocio 2000: $2.000.');
      await camila.get(`/api/gastos/${mayor.gasto}`).expect(200);
    });

    it.each([
      ['no es sobre gastos', null],
      ['la fecha no existe', { desde: '2026-02-31' }],
      ['el período está al revés', { desde: '2026-12-01', hasta: '2026-11-01' }],
    ])('no responde si %s', async (_nombre, consulta) => {
      const { texto, problema } = await preguntar(jefe, consulta);
      expect(texto).toBeNull();
      expect(problema).toContain('Solo puedo buscar y sumar gastos');
    });

    it('revisa el largo de la pregunta', async () => {
      await jefe.post('/api/preguntas').send({ pregunta: '  ' }).expect(400);
      await jefe
        .post('/api/preguntas')
        .send({ pregunta: 'a'.repeat(201) })
        .expect(400);
      expect(traducir).not.toHaveBeenCalled();
    });

    it('si la IA falla lo explica, y si estaba ocupada no se descuenta', async () => {
      const usadas = async () =>
        (
          await conexion
            .model('Cuota')
            .findOne({ _id: /^visitante/ })
            .lean<{ usadas: number }>()
        )?.usadas;
      traducir.mockRejectedValueOnce(new IAOcupada());
      const ocupada = await jefe.post('/api/preguntas').send({ pregunta: '¿Cuánto?' });
      expect(ocupada.body.problema).toContain('ocupada');
      expect(await usadas()).toBe(0);
      traducir.mockRejectedValueOnce(new Error('se cayó'));
      const caida = await jefe.post('/api/preguntas').send({ pregunta: '¿Cuánto?' });
      expect(caida.body.problema).toContain('no pudo entender');
      expect(await usadas()).toBe(1);
    });

    it('tiene un tope al día, y las sugeridas siguen funcionando sin IA', async () => {
      // En los tests el tope son 8 al día, menos que los 10 por visitante
      expect(USOS_POR_VISITANTE.pregunta).toBeGreaterThan(8);
      for (let i = 0; i < 8; i++) expect((await preguntar(jefe, {})).problema).toBeNull();
      expect((await preguntar(jefe, {})).problema).toContain('todas las preguntas de hoy');

      traducir.mockClear();
      const sugeridas = (await jefe.get('/api/preguntas').expect(200)).body as { id: string }[];
      const textos: string[] = [];
      for (const { id } of sugeridas) {
        const { body } = await jefe.get(`/api/preguntas/${id}`).expect(200);
        textos.push(body.texto);
      }
      expect(textos).toEqual([
        '$17.000 en 2 gastos.',
        '$51.000 en 4 gastos.',
        'Es 1 gasto.',
        'El más caro es Negocio 32000, de Diego Fuentes: $32.000.',
      ]);
      expect(traducir).not.toHaveBeenCalled();
      await jefe.get('/api/preguntas/inventada').expect(404);
    });
  });
});
