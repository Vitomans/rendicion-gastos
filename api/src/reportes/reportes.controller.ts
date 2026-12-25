import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { esquemaMes } from '../gastos/datos-gasto';
import { UsuarioActual } from '../sesion/decoradores';
import type { Usuario } from '../sesion/usuario';
import { PreguntasService } from './preguntas.service';
import { ReportesService } from './reportes.service';

const esquemaReporte = z.object({ mes: esquemaMes.optional() });
const esquemaPregunta = z.object({
  pregunta: z
    .string({ error: 'escribe una pregunta' })
    .trim()
    .min(3, 'escribe una pregunta')
    .max(200, 'la pregunta es demasiado larga'),
});

@Controller()
export class ReportesController {
  constructor(
    private readonly reportes: ReportesService,
    private readonly preguntas: PreguntasService,
  ) {}

  @Get('reportes')
  reporte(
    @UsuarioActual() usuario: Usuario,
    @Query({ schema: esquemaReporte }) { mes }: { mes?: string },
  ) {
    return this.reportes.delMes(usuario, mes);
  }

  @Get('preguntas')
  sugeridas(@UsuarioActual() usuario: Usuario) {
    return this.preguntas.sugeridas(usuario);
  }

  @Post('preguntas')
  @HttpCode(200)
  preguntar(
    @UsuarioActual() usuario: Usuario,
    @Body({ schema: esquemaPregunta }) { pregunta }: { pregunta: string },
  ) {
    return this.preguntas.responder(usuario, pregunta);
  }

  @Get('preguntas/:id')
  responderSugerida(@UsuarioActual() usuario: Usuario, @Param('id') id: string) {
    return this.preguntas.responderSugerida(usuario, id);
  }
}
