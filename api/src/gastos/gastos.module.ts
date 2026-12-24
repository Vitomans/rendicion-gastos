import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BoletasModule } from '../boletas/boletas.module';
import { Gasto, GastoSchema } from './gasto.schema';
import { GastosController } from './gastos.controller';
import { GastosService } from './gastos.service';

@Module({
  imports: [BoletasModule, MongooseModule.forFeature([{ name: Gasto.name, schema: GastoSchema }])],
  controllers: [GastosController],
  providers: [GastosService],
  exports: [GastosService],
})
export class GastosModule {}
