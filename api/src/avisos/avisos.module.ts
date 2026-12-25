import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GastosModule } from '../gastos/gastos.module';
import { AutomatizacionesController } from './automatizaciones.controller';
import { AvisoAutomatico, AvisoAutomaticoSchema } from './aviso.schema';
import { AvisosController } from './avisos.controller';
import { AvisosService } from './avisos.service';
import { ResumenesService } from './resumenes.service';

@Module({
  imports: [
    GastosModule,
    MongooseModule.forFeature([{ name: AvisoAutomatico.name, schema: AvisoAutomaticoSchema }]),
  ],
  controllers: [AvisosController, AutomatizacionesController],
  providers: [AvisosService, ResumenesService],
  exports: [AvisosService],
})
export class AvisosModule {}
