import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { SQSBatchResponse, SQSEvent } from 'aws-lambda';
import { z } from 'zod';
import { BoletasModule } from './boletas/boletas.module';
import { LecturasService } from './boletas/lecturas.service';
import { BaseModule } from './config/base.module';

// Lo que corre en AWS Lambda. SQS la llama con cada foto que llega a la fila.
// Usa los mismos servicios que la API, sin las rutas.

/** Cuántas veces se intenta leer una foto si la IA está ocupada. Entre una y otra pasa un minuto. */
export const INTENTOS = 3;

const mensaje = z.object({ foto: z.string().regex(/^[0-9a-f]{24}$/) });

@Module({ imports: [BaseModule, BoletasModule] })
class LambdaModule {}

// AWS reutiliza el proceso entre llamadas: la conexión a MongoDB se abre una sola vez
let lecturas: Promise<LecturasService> | undefined;

async function arrancar(): Promise<LecturasService> {
  const app = await NestFactory.createApplicationContext(LambdaModule, {
    logger: ['warn', 'error'],
    // Sin esto, un error al partir cierra el proceso y no se ve la causa
    abortOnError: false,
  });
  return app.get(LecturasService);
}

/** Las fotos que devuelve como fallidas vuelven a la fila. Las demás se sacan. */
export async function handler({ Records }: SQSEvent): Promise<SQSBatchResponse> {
  lecturas ??= arrancar().catch((error: unknown) => {
    lecturas = undefined; // la próxima llamada lo intenta de nuevo
    throw error;
  });
  const servicio = await lecturas;
  const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];
  for (const { messageId, body, attributes } of Records) {
    try {
      const { foto } = mensaje.parse(JSON.parse(body));
      const esElUltimo = Number(attributes.ApproximateReceiveCount) >= INTENTOS;
      if (await servicio.leerDeLaFila(foto, esElUltimo)) continue;
    } catch (error) {
      console.error(`Falló el mensaje ${messageId}:`, error);
    }
    batchItemFailures.push({ itemIdentifier: messageId });
  }
  return { batchItemFailures };
}
