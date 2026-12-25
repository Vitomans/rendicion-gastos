import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import type { Entorno } from '../config/entorno';
import { BoletasController } from './boletas.controller';
import { BoletasService } from './boletas.service';
import { IAModule } from '../ia/ia.module';
import { Foto, FotoSchema } from './foto.schema';
import { Lector } from './lector';
import { LectorDeMentira } from './lector-de-mentira';
import { LectorGroq } from './lector-groq';

@Module({
  imports: [IAModule, MongooseModule.forFeature([{ name: Foto.name, schema: FotoSchema }])],
  controllers: [BoletasController],
  providers: [
    BoletasService,
    {
      // Quien pide un Lector recibe el que diga el .env
      provide: Lector,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Entorno, true>): Lector => {
        const clave = config.get('GROQ_API_KEY', { infer: true });
        if (config.get('IA', { infer: true }) === 'groq' && clave) return new LectorGroq(clave);
        new Logger('Lector').warn('Las boletas se leen de mentira (IA=mentira).');
        return new LectorDeMentira();
      },
    },
  ],
  exports: [BoletasService],
})
export class BoletasModule {}
