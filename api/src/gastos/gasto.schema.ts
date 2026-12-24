import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';
import type { Persona } from '../sesion/usuario';

export const TIPOS = ['boleta', 'factura'] as const;
export type Tipo = (typeof TIPOS)[number];

export const CATEGORIAS = [
  'transporte',
  'combustible',
  'alimentacion',
  'alojamiento',
  'materiales',
  'otros',
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const ESTADOS = ['borrador', 'enviado', 'aprobado', 'rechazado'] as const;
export type Estado = (typeof ESTADOS)[number];

export const ACCIONES = ['creado', 'editado', 'enviado', 'aprobado', 'rechazado'] as const;
export type Accion = (typeof ACCIONES)[number];

@Schema({ _id: false })
class Autor implements Persona {
  @Prop({ type: String, required: true })
  id: string;

  @Prop({ type: String, required: true })
  nombre: string;
}
const AutorSchema = SchemaFactory.createForClass(Autor);

@Schema({ _id: false })
export class Movimiento {
  @Prop({ type: String, required: true, enum: ACCIONES })
  accion: Accion;

  @Prop({ type: String, required: true })
  quien: string;

  @Prop({ type: Date, required: true })
  cuando: Date;

  /** Por qué se rechazó. En los demás pasos es null. */
  @Prop({ type: String, default: null })
  motivo: string | null;
}
const MovimientoSchema = SchemaFactory.createForClass(Movimiento);

/** Los datos que no se saben quedan en null: no se inventan. */
@Schema({ collection: 'gastos', versionKey: false })
export class Gasto {
  _id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  espacio: Types.ObjectId;

  @Prop({ type: AutorSchema, required: true })
  autor: Persona;

  @Prop({ type: String, required: true, enum: TIPOS })
  tipo: Tipo;

  @Prop({ type: String, required: true })
  proveedor: string;

  @Prop({ type: String, default: null })
  rut: string | null;

  @Prop({ type: String, default: null })
  numero: string | null;

  /** El día escrito en el documento ("2026-12-24"). Es texto para que no cambie con la zona horaria. */
  @Prop({ type: String, required: true })
  fecha: string;

  /** En pesos, sin decimales. */
  @Prop({ type: Number, required: true })
  total: number;

  @Prop({ type: Number, default: null })
  iva: number | null;

  @Prop({ type: String, required: true, enum: CATEGORIAS })
  categoria: Categoria;

  /** La foto del documento, si se escaneó. Está en la colección "fotos". */
  @Prop({ type: SchemaTypes.ObjectId, default: null })
  foto: Types.ObjectId | null;

  @Prop({ type: String, required: true, enum: ESTADOS, default: 'borrador' })
  estado: Estado;

  @Prop({ type: [MovimientoSchema], default: [] })
  historial: Movimiento[];

  @Prop({ type: Date, required: true })
  venceEn: Date;
}

export const GastoSchema = SchemaFactory.createForClass(Gasto);
// La lista siempre busca dentro de un espacio y ordena por fecha
GastoSchema.index({ espacio: 1, fecha: -1, _id: -1 });
// Índice TTL: MongoDB borra solo cada gasto cuando llega su fecha "venceEn"
GastoSchema.index({ venceEn: 1 }, { expireAfterSeconds: 0 });
