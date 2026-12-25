import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { Imagen } from './lector';

/** Los bytes de una foto, cuando las fotos se guardan en MongoDB. */
@Schema({ collection: 'archivos', versionKey: false })
export class Archivo {
  @Prop({ type: String })
  _id: string;

  @Prop({ type: String, required: true })
  tipo: Imagen['tipo'];

  @Prop({ type: Buffer, required: true })
  datos: Buffer;

  @Prop({ type: Date, required: true })
  venceEn: Date;
}

export const ArchivoSchema = SchemaFactory.createForClass(Archivo);
// Índice TTL: MongoDB borra sola cada foto cuando llega su fecha "venceEn"
ArchivoSchema.index({ venceEn: 1 }, { expireAfterSeconds: 0 });
