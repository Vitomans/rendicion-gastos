import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AsistenteModule } from './asistente/asistente.module';
import { AvisosModule } from './avisos/avisos.module';
import { Entorno, validarEntorno } from './config/entorno';
import { GastosModule } from './gastos/gastos.module';
import { PlanillasModule } from './planillas/planillas.module';
import { ReportesModule } from './reportes/reportes.module';
import { SaludModule } from './salud/salud.module';
import { SesionModule } from './sesion/sesion.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarEntorno }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Entorno, true>) => ({
        uri: config.get('MONGODB_URI', { infer: true }),
        serverSelectionTimeoutMS: 5000,
      }),
    }),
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
