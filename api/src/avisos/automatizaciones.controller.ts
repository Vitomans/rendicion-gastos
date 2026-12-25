import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { Publica } from '../sesion/decoradores';
import { AvisosService } from './avisos.service';
import { ClaveGuard } from './clave.guard';
import { esquemaAviso, esquemaEspera, type NuevoAviso } from './datos-aviso';
import { ResumenesService } from './resumenes.service';

/** Lo que usa n8n. No hay una persona ni una sesión: entra con una clave (por eso @Publica). */
@Publica()
@UseGuards(ClaveGuard)
@Controller('automatizaciones')
export class AutomatizacionesController {
  constructor(
    private readonly resumenes: ResumenesService,
    private readonly avisos: AvisosService,
  ) {}

  @Get('pendientes')
  pendientes(@Query({ schema: esquemaEspera }) { dias }: { dias: number }) {
    return this.resumenes.pendientes(dias);
  }

  @Get('semana')
  semana() {
    return this.resumenes.semana();
  }

  @Post('avisos')
  @HttpCode(200)
  async crear(@Body({ schema: esquemaAviso }) aviso: NuevoAviso) {
    return { creado: await this.avisos.crear(aviso) };
  }
}
