import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken, MongooseModule } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { conexionAws } from '../config/conexion-aws';
import type { Entorno } from '../config/entorno';
import { IAModule } from '../ia/ia.module';
import { Almacen } from './almacen';
import { AlmacenMongo } from './almacen-mongo';
import { AlmacenS3 } from './almacen-s3';
import { Archivo, ArchivoSchema } from './archivo.schema';
import { BoletasController } from './boletas.controller';
import { BoletasService } from './boletas.service';
import { Fila, FilaSqs } from './fila';
import { Foto, FotoSchema } from './foto.schema';
import { LecturasService } from './lecturas.service';
import { Lector } from './lector';
import { LectorDeMentira } from './lector-de-mentira';
import { LectorGroq } from './lector-groq';

type Config = ConfigService<Entorno, true>;

/** Lo que hace falta para usar AWS, o null con FILA=local. validarEntorno ya revisó que esté completo. */
function datosDeAws(config: Config) {
  const leer = (nombre: keyof Entorno) => config.get<string | undefined>(nombre);
  const [bucket, fila] = [leer('BUCKET_FOTOS'), leer('URL_FILA')];
  if (leer('FILA') !== 'aws' || !bucket || !fila) return null;
  const conexion = conexionAws({
    REGION_AWS: leer('REGION_AWS'),
    CLAVE_AWS_ID: leer('CLAVE_AWS_ID'),
    CLAVE_AWS: leer('CLAVE_AWS'),
  });
  return { bucket, fila, conexion };
}

@Module({
  imports: [
    IAModule,
    MongooseModule.forFeature([
      { name: Foto.name, schema: FotoSchema },
      { name: Archivo.name, schema: ArchivoSchema },
    ]),
  ],
  controllers: [BoletasController],
  // Las piezas que se pueden cambiar. Quien pide una recibe la que diga el .env.
  providers: [
    BoletasService,
    LecturasService,
    {
      provide: Lector,
      inject: [ConfigService],
      useFactory: (config: Config): Lector => {
        const clave = config.get('GROQ_API_KEY', { infer: true });
        if (config.get('IA', { infer: true }) === 'groq' && clave) return new LectorGroq(clave);
        new Logger('Lector').warn('Las boletas se leen de mentira (IA=mentira).');
        return new LectorDeMentira();
      },
    },
    {
      provide: Almacen,
      inject: [ConfigService, getModelToken(Archivo.name)],
      useFactory: (config: Config, archivos: Model<Archivo>): Almacen => {
        const aws = datosDeAws(config);
        return aws ? new AlmacenS3(aws.bucket, aws.conexion) : new AlmacenMongo(archivos);
      },
    },
    {
      provide: Fila,
      inject: [ConfigService],
      useFactory: (config: Config): Fila | null => {
        const aws = datosDeAws(config);
        return aws && new FilaSqs(aws.fila, aws.conexion);
      },
    },
  ],
  exports: [BoletasService, LecturasService],
})
export class BoletasModule {}
