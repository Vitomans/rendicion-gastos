import { IAOcupada } from '../ia/ia-ocupada';
import { LectorGroq } from './lector-groq';

const IMAGEN = { datos: Buffer.from('foto'), tipo: 'image/jpeg' as const };

/** Un Groq de mentira: guarda lo que recibe y responde lo que se le diga. */
function groq(estado: number, cuerpo: object) {
  const pedidos: string[] = [];
  const lector = new LectorGroq('clave', async (_url, opciones) => {
    pedidos.push(opciones?.body as string);
    return Response.json(cuerpo, { status: estado });
  });
  return { lector, pedidos };
}
const respuesta = (content: string) => ({
  choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
});

describe('LectorGroq', () => {
  it('manda la foto y la forma pedida, y entrega el JSON', async () => {
    const { lector, pedidos } = groq(200, respuesta('{"total":40500}'));
    expect(await lector.leer(IMAGEN)).toEqual({ total: 40_500 });
    expect(pedidos[0]).toContain('data:image/jpeg;base64,Zm90bw==');
    expect(pedidos[0]).toContain('NO es el efectivo entregado');
    // Un JSON Schema en las instrucciones hacía que el modelo lo copiara en vez de leer
    expect(pedidos[0]).not.toContain('$schema');
    expect(JSON.parse(pedidos[0]).response_format).toEqual({ type: 'json_object' });
  });

  it('al llegar al límite lo dice, y no reintenta', async () => {
    const { lector, pedidos } = groq(429, { error: { message: 'Rate limit reached' } });
    await expect(lector.leer(IMAGEN)).rejects.toThrow(IAOcupada);
    expect(pedidos).toHaveLength(1);
  });

  it('otros errores pasan tal cual, también sin reintentar', async () => {
    const { lector, pedidos } = groq(500, { error: { message: 'roto' } });
    await expect(lector.leer(IMAGEN)).rejects.not.toThrow(IAOcupada);
    expect(pedidos).toHaveLength(1);
  });

  it('falla si la respuesta no es JSON', async () => {
    const { lector } = groq(200, respuesta('No puedo leerla'));
    await expect(lector.leer(IMAGEN)).rejects.toThrow();
  });
});
