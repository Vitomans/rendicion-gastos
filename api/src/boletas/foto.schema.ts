import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';
import type { Imagen } from './lector';

/** La foto va en su propia colección: así, listar los gastos no carga las imágenes. */
@Schema({ collection: 'fotos', versionKey: false })
export class Foto {
  _id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true, index: true })
  espacio: Types.ObjectId;

  /** El id de quien la subió */
  @Prop({ type: String, required: true })
  autor: string;

  @Prop({ type: String, required: true })
  tipo: Imagen['tipo'];

  @Prop({ type: Buffer, required: true })
  datos: Buffer;

  /** true cuando ya está en un gasto. Cada foto sirve para uno solo. */
  @Prop({ type: Boolean, default: false })
  usada: boolean;

  @Prop({ type: Date, required: true })
  venceEn: Date;
}

export const FotoSchema = SchemaFactory.createForClass(Foto);
// Índice TTL: MongoDB borra sola cada foto cuando llega su fecha "venceEn"
FotoSchema.index({ venceEn: 1 }, { expireAfterSeconds: 0 });
