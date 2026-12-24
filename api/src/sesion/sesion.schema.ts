import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';
import { type Rol, ROLES } from './usuario';

@Schema({ collection: 'sesiones', versionKey: false })
export class Sesion {
  /** La huella (hash) de la clave que está en la cookie. La clave misma no se guarda. */
  @Prop({ type: String })
  _id: string;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  espacio: Types.ObjectId;

  @Prop({ type: String, required: true, enum: ROLES })
  rol: Rol;

  @Prop({ type: Date, required: true })
  venceEn: Date;
}

export const SesionSchema = SchemaFactory.createForClass(Sesion);
// Índice TTL: MongoDB borra solo cada sesión cuando llega su fecha "venceEn"
SesionSchema.index({ venceEn: 1 }, { expireAfterSeconds: 0 });
