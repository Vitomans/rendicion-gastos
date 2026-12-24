import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Gasto, GastoSchema } from './gasto.schema';
import { GastosController } from './gastos.controller';
import { GastosService } from './gastos.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: Gasto.name, schema: GastoSchema }])],
  controllers: [GastosController],
  providers: [GastosService],
  exports: [GastosService],
})
export class GastosModule {}
