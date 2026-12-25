import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Cuota, CuotaSchema } from './cuota.schema';
import { CuotasService } from './cuotas.service';

/** Lo que comparten las dos partes que usan IA: leer boletas y entender preguntas. */
@Module({
  imports: [MongooseModule.forFeature([{ name: Cuota.name, schema: CuotaSchema }])],
  providers: [CuotasService],
  exports: [CuotasService],
})
export class IAModule {}
