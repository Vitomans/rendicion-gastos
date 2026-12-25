import {
  DeleteObjectsCommand,
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { Almacen } from './almacen';
import { tipoDeImagen } from './imagen';
import type { Imagen } from './lector';

/** Guarda las fotos en un bucket privado de S3. Una regla del bucket borra las viejas. */
export class AlmacenS3 extends Almacen {
  private readonly s3: S3Client;

  constructor(
    private readonly bucket: string,
    conexion: S3ClientConfig,
  ) {
    super();
    // El AWS de mentira no tiene una dirección por bucket, como sí tiene el de verdad
    this.s3 = new S3Client({ ...conexion, forcePathStyle: Boolean(process.env.AWS_ENDPOINT_URL) });
  }

  async guardar(clave: string, { datos, tipo }: Imagen): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: clave, Body: datos, ContentType: tipo }),
    );
  }

  async abrir(clave: string): Promise<Imagen | null> {
    try {
      const { Body } = await this.s3.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: clave }),
      );
      if (!Body) return null;
      const datos = Buffer.from(await Body.transformToByteArray());
      const tipo = tipoDeImagen(datos);
      return tipo && { datos, tipo };
    } catch (error) {
      if (error instanceof NoSuchKey) return null;
      throw error;
    }
  }

  async borrar(claves: string[]): Promise<void> {
    if (!claves.length) return;
    const Objects = claves.map((Key) => ({ Key }));
    const { Errors } = await this.s3.send(
      new DeleteObjectsCommand({ Bucket: this.bucket, Delete: { Objects, Quiet: true } }),
    );
    // S3 responde bien aunque alguna no se haya podido borrar
    if (Errors?.length) throw new Error(`S3 no borró ${Errors.length} fotos: ${Errors[0].Code}`);
  }
}
