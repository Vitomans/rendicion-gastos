import {
  BadRequestException,
  type INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

/** Lo que comparten la API de verdad y la de los tests. */
export function configurarApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  // Revisa con Zod cada dato que lleva un "schema" y responde 400 diciendo qué campo está mal
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (problemas) =>
        new BadRequestException({
          statusCode: 400,
          message: 'Revisa los datos.',
          errores: Object.fromEntries(
            problemas.map(({ path, message }) => {
              const campo = path?.[0];
              return [typeof campo === 'string' ? campo : 'datos', message];
            }),
          ),
        }),
    }),
  );
  // Cierra bien la conexión a MongoDB cuando se apaga la API
  app.enableShutdownHooks();
}
