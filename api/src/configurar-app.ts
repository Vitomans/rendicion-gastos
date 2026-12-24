import { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

/** Lo que comparten la API de verdad y la de los tests. */
export function configurarApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.use(helmet());
  // Cierra bien la conexión a MongoDB cuando se apaga la API
  app.enableShutdownHooks();
}
