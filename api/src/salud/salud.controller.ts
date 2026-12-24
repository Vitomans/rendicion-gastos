import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SaludService } from './salud.service';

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
