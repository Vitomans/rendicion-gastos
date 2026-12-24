import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Publica } from '../sesion/decoradores';
import { SaludService } from './salud.service';

@Publica()
@Controller('salud')
export class SaludController {
  constructor(private readonly salud: SaludService) {}

  @Get()
  async revisar() {
    if (!(await this.salud.baseDeDatosResponde())) {
      throw new ServiceUnavailableException({ estado: 'error', baseDeDatos: 'sin conexión' });
    }
    return { estado: 'ok', baseDeDatos: 'conectada' };
  }
}
