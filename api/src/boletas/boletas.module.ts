import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import type { Entorno } from '../config/entorno';
import { BoletasController } from './boletas.controller';
import { BoletasService } from './boletas.service';
import { Cuota, CuotaSchema } from '../ia/cuota.schema';
import { CuotasService } from '../ia/cuotas.service';
import { Foto, FotoSchema } from './foto.schema';
import { Lector } from './lector';
import { LectorDeMentira } from './lector-de-mentira';
import { LectorGroq } from './lector-groq';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Foto.name, schema: FotoSchema },
      { name: Cuota.name, schema: CuotaSchema },
    ]),
  ],
  controllers: [BoletasController],
  providers: [
    BoletasService,
    CuotasService,
    {
      // Quien pide un Lector recibe el que diga el .env
      provide: Lector,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Entorno, true>): Lector => {
        const clave = config.get('GROQ_API_KEY', { infer: true });
        if (config.get('LECTOR', { infer: true }) === 'groq' && clave) return new LectorGroq(clave);
        new Logger('Lector').warn('Las boletas se leen de mentira (LECTOR=mentira).');
        return new LectorDeMentira();
      },
    },
  ],
  exports: [BoletasService],
})
export class BoletasModule {}
