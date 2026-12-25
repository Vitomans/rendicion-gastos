import { Module } from '@nestjs/common';
import { GastosModule } from '../gastos/gastos.module';
import { PlanillasController } from './planillas.controller';
import { PlanillasService } from './planillas.service';

@Module({
  imports: [GastosModule],
  controllers: [PlanillasController],
  providers: [PlanillasService],
})
export class PlanillasModule {}
