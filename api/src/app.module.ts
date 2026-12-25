import { Module } from '@nestjs/common';
import { AsistenteModule } from './asistente/asistente.module';
import { AvisosModule } from './avisos/avisos.module';
import { BaseModule } from './config/base.module';
import { GastosModule } from './gastos/gastos.module';
import { PlanillasModule } from './planillas/planillas.module';
import { ReportesModule } from './reportes/reportes.module';
import { SaludModule } from './salud/salud.module';
import { SesionModule } from './sesion/sesion.module';

@Module({
  imports: [
    BaseModule,
    SaludModule,
    SesionModule,
    GastosModule,
    AvisosModule,
    PlanillasModule,
    ReportesModule,
    AsistenteModule,
  ],
})
export class AppModule {}
