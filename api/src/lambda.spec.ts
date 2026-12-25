import { NestFactory } from '@nestjs/core';
import type { SQSRecord } from 'aws-lambda';
import { handler } from './lambda';

const FOTO = 'a'.repeat(24);
const leerDeLaFila = jest.fn<Promise<boolean>, [string, boolean]>();
const mensaje = (messageId: string, body: string, vez = '1') =>
  ({ messageId, body, attributes: { ApproximateReceiveCount: vez } }) as SQSRecord;

describe('la Lambda', () => {
  beforeAll(() => {
    jest
      .spyOn(NestFactory, 'createApplicationContext')
      .mockRejectedValueOnce(new Error('MongoDB no responde'))
      .mockResolvedValue({ get: () => ({ leerDeLaFila }) } as never);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  beforeEach(() => leerDeLaFila.mockReset().mockResolvedValue(true));

  const recibir = (...Records: SQSRecord[]) => handler({ Records });
  const cuerpo = JSON.stringify({ foto: FOTO });

  it('si no pudo partir, lo intenta de nuevo en la próxima llamada', async () => {
    await expect(recibir(mensaje('1', cuerpo))).rejects.toThrow('MongoDB no responde');
    expect(await recibir(mensaje('1', cuerpo))).toEqual({ batchItemFailures: [] });
  });

  it('devuelve a la fila solo lo que no se pudo leer', async () => {
    leerDeLaFila.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('S3 falló'));
    const respuesta = await recibir(
      mensaje('ocupada', cuerpo),
      mensaje('con error', cuerpo),
      mensaje('bien', cuerpo),
      mensaje('sin sentido', '{"foto":"x"}'),
    );
    expect(respuesta.batchItemFailures.map((f) => f.itemIdentifier)).toEqual([
      'ocupada',
      'con error',
      'sin sentido',
    ]);
  });

  it('sabe cuándo es el último intento', async () => {
    await recibir(mensaje('1', cuerpo, '2'), mensaje('2', cuerpo, '3'));
    expect(leerDeLaFila.mock.calls).toEqual([
      [FOTO, false],
      [FOTO, true],
    ]);
  });
});
