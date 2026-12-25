import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Entorno } from '../config/entorno';
import { GastosModule } from '../gastos/gastos.module';
import { IAModule } from '../ia/ia.module';
import { CalculosService } from './calculos.service';
import { PreguntasService } from './preguntas.service';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';
import { Traductor } from './traductor';
import { TraductorDeMentira } from './traductor-de-mentira';
import { TraductorGroq } from './traductor-groq';

@Module({
  imports: [GastosModule, IAModule],
  controllers: [ReportesController],
  providers: [
    CalculosService,
    ReportesService,
    PreguntasService,
    {
      provide: Traductor,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Entorno, true>): Traductor => {
        const clave = config.get('GROQ_API_KEY', { infer: true });
        if (config.get('IA', { infer: true }) === 'groq' && clave) return new TraductorGroq(clave);
        new Logger('Traductor').warn('Las preguntas se entienden de mentira (IA=mentira).');
        return new TraductorDeMentira();
      },
    },
  ],
  exports: [PreguntasService],
})
export class ReportesModule {}
