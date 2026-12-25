import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GastosModule } from '../gastos/gastos.module';
import { ReportesModule } from '../reportes/reportes.module';
import { AsistenteController, McpController } from './asistente.controller';
import { ClaveDeAsistente, ClaveDeAsistenteSchema } from './clave.schema';
import { ClavesService } from './claves.service';
import { HerramientasService } from './herramientas.service';

@Module({
  imports: [
    GastosModule,
    ReportesModule,
    MongooseModule.forFeature([{ name: ClaveDeAsistente.name, schema: ClaveDeAsistenteSchema }]),
  ],
  controllers: [AsistenteController, McpController],
  providers: [ClavesService, HerramientasService],
  exports: [ClavesService],
})
export class AsistenteModule {}
