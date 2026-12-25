import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

/** Cuántas lecturas con IA se han hecho: hay un contador por día y uno por visitante. */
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
