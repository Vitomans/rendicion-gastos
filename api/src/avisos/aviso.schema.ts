import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';
import { type Rol, ROLES } from '../sesion/usuario';

export const TIPOS_DE_AVISO = ['pendientes', 'semana'] as const;
export type TipoDeAviso = (typeof TIPOS_DE_AVISO)[number];

/** Un mensaje para una persona. Los escribe n8n, salvo los de ejemplo. */
@Schema({ collection: 'avisos', versionKey: false })
export class AvisoAutomatico {
  _id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  espacio: Types.ObjectId;

  @Prop({ type: String, required: true, enum: ROLES })
  para: Rol;

  @Prop({ type: String, required: true, enum: TIPOS_DE_AVISO })
  tipo: TipoDeAviso;

  /** El día o la semana de la que habla: sirve para no avisar dos veces lo mismo */
  @Prop({ type: String, required: true })
  periodo: string;

  @Prop({ type: String, required: true })
  titulo: string;

  @Prop({ type: String, required: true })
  texto: string;

  /** Los gastos de los que habla */
  @Prop({ type: [SchemaTypes.ObjectId], default: [] })
  gastos: Types.ObjectId[];

  @Prop({ type: Boolean, default: false })
  ejemplo: boolean;

  @Prop({ type: Boolean, default: false })
  leido: boolean;

  @Prop({ type: Date, required: true })
  creadoEn: Date;

  @Prop({ type: Date, required: true })
  venceEn: Date;
}

export const AvisoAutomaticoSchema = SchemaFactory.createForClass(AvisoAutomatico);
// Si n8n corre dos veces, el segundo aviso igual choca con este índice y no se repite
AvisoAutomaticoSchema.index({ espacio: 1, para: 1, tipo: 1, periodo: 1 }, { unique: true });
AvisoAutomaticoSchema.index({ venceEn: 1 }, { expireAfterSeconds: 0 });
