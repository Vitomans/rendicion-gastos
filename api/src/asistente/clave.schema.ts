import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';
import { type Rol, ROLES } from '../sesion/usuario';

/** La clave con que un asistente de IA entra a nombre de una persona. */
@Schema({ collection: 'claves_de_asistente', versionKey: false })
export class ClaveDeAsistente {
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  espacio: Types.ObjectId;

  @Prop({ type: String, required: true, enum: ROLES })
  rol: Rol;

  /** El hash de la clave. La clave misma no se guarda: se muestra una sola vez. */
  @Prop({ type: String, required: true })
  huella: string;

  @Prop({ type: Date, default: null })
  usadaEn: Date | null;

  @Prop({ type: Date, required: true })
  venceEn: Date;
}

export const ClaveDeAsistenteSchema = SchemaFactory.createForClass(ClaveDeAsistente);
// Una por persona: crear otra reemplaza a la anterior
ClaveDeAsistenteSchema.index({ espacio: 1, rol: 1 }, { unique: true });
ClaveDeAsistenteSchema.index({ huella: 1 }, { unique: true });
ClaveDeAsistenteSchema.index({ venceEn: 1 }, { expireAfterSeconds: 0 });
