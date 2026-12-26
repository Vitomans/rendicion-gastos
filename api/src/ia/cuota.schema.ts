import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

/** Los contadores: usos de la IA por día y por visitante, y entradas por conexión. */
@Schema({ collection: 'cuotas', versionKey: false })
export class Cuota {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: Number, required: true })
  usadas: number;

  @Prop({ type: Date, required: true })
  venceEn: Date;
}

export const CuotaSchema = SchemaFactory.createForClass(Cuota);
CuotaSchema.index({ venceEn: 1 }, { expireAfterSeconds: 0 });
