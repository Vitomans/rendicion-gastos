import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { AsistenteModule } from '../asistente/asistente.module';
import { AvisosModule } from '../avisos/avisos.module';
import { GastosModule } from '../gastos/gastos.module';
import { IAModule } from '../ia/ia.module';
import { RolesGuard } from './roles.guard';
import { SesionController } from './sesion.controller';
import { SesionGuard } from './sesion.guard';
import { Sesion, SesionSchema } from './sesion.schema';
import { SesionService } from './sesion.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Sesion.name, schema: SesionSchema }]),
    GastosModule,
    AvisosModule,
    AsistenteModule,
    IAModule,
  ],
  controllers: [SesionController],
  providers: [
    SesionService,
    // APP_GUARD los aplica a toda la API, en este orden: primero quién eres, después qué puedes hacer
    { provide: APP_GUARD, useClass: SesionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class SesionModule {}
