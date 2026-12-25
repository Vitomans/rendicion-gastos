import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { Connection } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { levantarApi } from './levantar-api';

const TAXI = {
  tipo: 'boleta',
  proveedor: 'Taxi Austral',
  fecha: '2026-12-20',
  total: 7_500,
  categoria: 'transporte',
};

describe('Asistente conectado por MCP', () => {
  let app: INestApplication<App>;
  let conexion: Connection;
  let direccion: URL;
  const clientes: Client[] = [];

  beforeAll(async () => {
    app = await levantarApi();
    conexion = app.get<Connection>(getConnectionToken());
    // El cliente de MCP necesita una dirección de verdad. El puerto 0 es "cualquiera que esté libre".
    await app.listen(0);
    const { port } = (app.getHttpServer() as Server).address() as AddressInfo;
    direccion = new URL(`http://localhost:${port}/api/mcp`);
  });
  afterAll(async () => {
    await Promise.all(clientes.map((c) => c.close()));
    await conexion.dropDatabase();
    await app.close();
  });

  async function persona(rol: 'trabajador' | 'jefe') {
    const navegador = request.agent(app.getHttpServer());
    await navegador.post('/api/sesion').send({ rol }).expect(201);
    const { clave } = (await navegador.post('/api/asistente').expect(201)).body as {
      clave: string;
    };
    return { navegador, clave };
  }

  /** "auto" usa la versión más nueva de MCP. Sin eso habla la anterior, como muchos programas. */
  async function conectar(clave: string, mode: 'auto' | 'legacy' = 'auto') {
    const cliente = new Client(
      { name: 'prueba', version: '1.0.0' },
      { versionNegotiation: { mode } },
    );
    await cliente.connect(
      new StreamableHTTPClientTransport(direccion, {
        requestInit: { headers: { Authorization: `Bearer ${clave}` } },
      }),
    );
    clientes.push(cliente);
    return cliente;
  }

  async function usar(cliente: Client, name: string, datos: Record<string, unknown> = {}) {
    const { content, isError } = await cliente.callTool({ name, arguments: datos });
    const [parte] = content;
    const texto = parte.type === 'text' ? parte.text : '';
    return { texto, fallo: isError === true, datos: isError ? null : JSON.parse(texto) };
  }

  it.each(['auto', 'legacy'] as const)('se conecta y ve sus herramientas (%s)', async (modo) => {
    const nombres = async (rol: 'trabajador' | 'jefe') => {
      const { tools } = await (await conectar((await persona(rol)).clave, modo)).listTools();
      return tools.map((t) => t.name);
    };
    const lectura = ['consultar_gastos', 'buscar_gastos', 'ver_gasto'];
    expect(await nombres('jefe')).toEqual(lectura);
    expect(await nombres('trabajador')).toEqual([...lectura, 'crear_borrador']);
  });

  it('sin una clave válida no entra, tampoco con la sesión de la página', async () => {
    const { navegador } = await persona('jefe');
    await navegador.post('/api/mcp').send({}).expect(401);
    await navegador.post('/api/mcp').set('Authorization', 'Bearer cuadra_otra').expect(401);
    await request(app.getHttpServer()).post('/api/asistente').expect(401);
  });

  it('la clave se guarda como huella, y deja de servir al reemplazarla, borrarla o vencer', async () => {
    const { navegador, clave } = await persona('jefe');
    const entrar = (c: string) =>
      request(app.getHttpServer()).post('/api/mcp').set('Authorization', `Bearer ${c}`).send({});
    const Clave = conexion.model('ClaveDeAsistente');
    expect(JSON.stringify(await Clave.find().lean())).not.toContain(clave);

    expect((await navegador.get('/api/asistente')).body).toEqual({
      conectado: true,
      usadaEn: null,
    });
    expect((await entrar(clave)).status).not.toBe(401);
    expect((await navegador.get('/api/asistente')).body.usadaEn).not.toBeNull();

    const { clave: segunda } = (await navegador.post('/api/asistente')).body;
    await entrar(clave).expect(401);
    expect((await entrar(segunda)).status).not.toBe(401);
    await navegador.delete('/api/asistente').expect(204);
    await entrar(segunda).expect(401);

    const { clave: tercera } = (await navegador.post('/api/asistente')).body;
    await Clave.updateMany({}, { venceEn: new Date(Date.now() - 1000) });
    await entrar(tercera).expect(401);
  });

  it('al salir de la página, el asistente también queda afuera', async () => {
    const { navegador, clave } = await persona('trabajador');
    await navegador.delete('/api/sesion').expect(204);
    await expect(conectar(clave)).rejects.toThrow();
  });

  it('responde lo mismo que la página, con los permisos de cada persona', async () => {
    const jefe = await persona('jefe');
    const delJefe = await conectar(jefe.clave);
    const enLaPagina = (await jefe.navegador.get('/api/gastos')).body as { total: number }[];
    const { datos } = await usar(delJefe, 'buscar_gastos');
    expect(datos.encontrados).toBe(enLaPagina.length);
    expect(datos.gastos.some((g: { estado: string }) => g.estado === 'borrador')).toBe(false);

    const camila = await conectar((await persona('trabajador')).clave);
    const suyos = (await usar(camila, 'buscar_gastos')).datos;
    expect(new Set(suyos.gastos.map((g: { persona: string }) => g.persona))).toEqual(
      new Set(['Camila Soto']),
    );
    // Un gasto de otro visitante no existe para ella, aunque sepa su id
    const ajeno = await usar(camila, 'ver_gasto', { id: datos.gastos[0].id });
    expect(ajeno).toMatchObject({ fallo: true, texto: 'No encontramos ese gasto.' });
    const deDiego = await usar(camila, 'consultar_gastos', { medida: 'total', persona: 'Diego' });
    expect(deDiego.texto).toContain('No encontramos "Diego"');
  });

  it('suma con la consulta que arma el asistente', async () => {
    const jefe = await conectar((await persona('jefe')).clave);
    const { datos } = await usar(jefe, 'consultar_gastos', {
      medida: 'cantidad',
      estado: 'enviado',
      agrupar: 'persona',
    });
    expect(datos.respuesta).toBe('6 gastos.');
    expect(datos.grupos[0]).toEqual({ nombre: 'Diego Fuentes', valor: 3 });

    // Una condición que no existe se rechaza, en vez de ignorarla
    expect((await usar(jefe, 'consultar_gastos', { medida: 'total', ciudad: 'Talca' })).fallo).toBe(
      true,
    );
    const alReves = { medida: 'total', desde: '2026-12-10', hasta: '2026-12-01' };
    expect((await usar(jefe, 'consultar_gastos', alReves)).texto).toContain('Revisa las fechas');
  });

  it('crea un borrador que la persona ve en la página, sin enviarlo', async () => {
    const { navegador, clave } = await persona('trabajador');
    const camila = await conectar(clave);
    const { datos } = await usar(camila, 'crear_borrador', TAXI);
    expect(datos.estado).toBe('borrador');
    const { body } = await navegador.get(`/api/gastos/${datos.id}`).expect(200);
    expect(body).toMatchObject({ ...TAXI, estado: 'borrador', permisos: { enviar: true } });

    const factura = await usar(camila, 'crear_borrador', { ...TAXI, tipo: 'factura' });
    expect(factura.fallo).toBe(true);
    expect(factura.texto).toContain('rut: escribe el RUT');
  });

  it('el jefe no puede crear, aunque llame a la herramienta por su nombre', async () => {
    const jefe = await conectar((await persona('jefe')).clave);
    await expect(usar(jefe, 'crear_borrador', TAXI)).rejects.toThrow();
  });
});
