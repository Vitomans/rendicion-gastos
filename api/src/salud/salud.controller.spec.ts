import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SaludController } from './salud.controller';
import { SaludService } from './salud.service';

async function crearControlador(responde: boolean) {
  const modulo = await Test.createTestingModule({
    controllers: [SaludController],
    providers: [
      { provide: SaludService, useValue: { baseDeDatosResponde: () => Promise.resolve(responde) } },
    ],
  }).compile();
  return modulo.get(SaludController);
}

describe('SaludController', () => {
  it('dice que todo está bien si MongoDB responde', async () => {
    const controlador = await crearControlador(true);
    await expect(controlador.revisar()).resolves.toEqual({
      estado: 'ok',
      baseDeDatos: 'conectada',
    });
  });

  it('responde 503 si MongoDB no responde', async () => {
    const controlador = await crearControlador(false);
    await expect(controlador.revisar()).rejects.toThrow(ServiceUnavailableException);
  });
});
