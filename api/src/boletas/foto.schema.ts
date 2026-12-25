import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';
import type { Resultado } from './lecturas.service';

/** Lo que se sabe de una foto. La imagen misma está en el Almacen. */
@Schema({ collection: 'fotos', versionKey: false })
export class Foto {
  _id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true, index: true })
  espacio: Types.ObjectId;

  /** El id de quien la subió */
  @Prop({ type: String, required: true })
  autor: string;

  /** Lo que se leyó. Es null mientras espera en la fila. */
  @Prop({ type: SchemaTypes.Mixed, default: null })
  resultado: Resultado | null;

  /** true cuando ya está en un gasto. Cada foto sirve para uno solo. */
  @Prop({ type: Boolean, default: false })
  usada: boolean;

  @Prop({ type: Date, required: true })
  venceEn: Date;
}

/** Con qué nombre se guarda la imagen */
export const claveDe = ({ _id, espacio }: Pick<Foto, '_id' | 'espacio'>) =>
  `fotos/${espacio.toString()}/${_id.toString()}`;

// minimize: false guarda también los objetos vacíos, como unas "dudas" sin ninguna duda
export const FotoSchema = SchemaFactory.createForClass(Foto).set('minimize', false);
// Índice TTL: MongoDB borra sola cada foto cuando llega su fecha "venceEn"
FotoSchema.index({ venceEn: 1 }, { expireAfterSeconds: 0 });
