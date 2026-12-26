import { IAOcupada } from '../ia/ia-ocupada';
import { TODO } from './consulta';
import { TraductorGroq } from './traductor-groq';

/** Un Groq de mentira: guarda lo que recibe y responde lo que se le diga. */
function groq(estado: number, cuerpo: object) {
  const pedidos: string[] = [];
  const traductor = new TraductorGroq('clave', async (_url, opciones) => {
    pedidos.push(opciones?.body as string);
    return Response.json(cuerpo, { status: estado });
  });
  return { traductor, pedidos };
}
const respuesta = (dato: unknown) => ({
  choices: [
    {
      index: 0,
      finish_reason: 'tool_calls',
      message: {
        role: 'assistant',
        content: '',
        tool_calls: [
          {
            id: 'x',
            type: 'function',
            function: { name: 'consultar_gastos', arguments: JSON.stringify(dato) },
          },
        ],
      },
    },
  ],
});
const CONSULTA = { ...TODO, categoria: 'transporte' };

describe('TraductorGroq', () => {
  it('manda la pregunta con los períodos calculados y la forma pedida', async () => {
    const { traductor, pedidos } = groq(200, respuesta({ consulta: CONSULTA }));
    // 2027-01-03 es domingo: su semana parte el lunes 28 de diciembre
    expect(await traductor.traducir('¿Y el taxi?', '2027-01-03')).toEqual(CONSULTA);
    const pedido = JSON.parse(pedidos[0]);
    expect(pedido.tool_choice.function.name).toBe('consultar_gastos');
    expect(pedido.tools[0].function.parameters.properties.consulta).toBeDefined();
    expect(pedido.messages[1].content).toBe('¿Y el taxi?');
    const instrucciones = pedido.messages[0].content;
    expect(instrucciones).toContain('Esta semana: 2026-12-28 a 2027-01-03');
    expect(instrucciones).toContain('Semana pasada: 2026-12-21 a 2026-12-27');
    expect(instrucciones).toContain('Mes pasado: 2026-12-01 a 2026-12-31');
    expect(instrucciones).toContain('Últimos 3 meses: 2026-11-01 a 2027-01-31');
  });

  it('entrega null si la pregunta no se puede responder', async () => {
    const { traductor } = groq(200, respuesta({ consulta: null }));
    expect(await traductor.traducir('¿Va a llover?', '2026-12-25')).toBeNull();
  });

  it('no responde a medias si una condición no cabe en la consulta', async () => {
    const { traductor } = groq(200, respuesta({ consulta: CONSULTA, noCabe: 'los lunes' }));
    expect(await traductor.traducir('¿Cuánto en taxi los lunes?', '2026-12-25')).toBeNull();
  });

  it('un campo que falta queda vacío', async () => {
    const { traductor } = groq(200, respuesta({ consulta: { medida: 'mayor' } }));
    expect(await traductor.traducir('x', '2026-12-25')).toEqual({ ...TODO, medida: 'mayor' });
  });

  it('no compara una categoría consigo misma', async () => {
    const { traductor } = groq(200, respuesta({ consulta: { ...CONSULTA, agrupar: 'categoria' } }));
    expect(await traductor.traducir('x', '2026-12-25')).toEqual(CONSULTA);
  });

  it.each([
    ['una medida', { ...CONSULTA, medida: 'borrar' }],
    ['una condición', { ...CONSULTA, dia: 'lunes' }],
  ])('no acepta %s que no existe', async (_nombre, consulta) => {
    const { traductor } = groq(200, respuesta({ consulta }));
    await expect(traductor.traducir('x', '2026-12-25')).rejects.toThrow();
  });

  it('al llegar al límite lo dice, y no reintenta', async () => {
    const { traductor, pedidos } = groq(429, { error: { message: 'Rate limit reached' } });
    await expect(traductor.traducir('x', '2026-12-25')).rejects.toThrow(IAOcupada);
    expect(pedidos).toHaveLength(1);
  });
});
