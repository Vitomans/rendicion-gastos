import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  PayloadTooLargeException,
} from '@nestjs/common';
import type { Response } from 'express';

/** El aviso de un archivo muy pesado viene en inglés: aquí se cambia. */
@Catch(PayloadTooLargeException)
export class ArchivoMuyPesado implements ExceptionFilter {
  constructor(private readonly message: string) {}

  catch(_error: PayloadTooLargeException, host: ArgumentsHost) {
    const { message } = this;
    host.switchToHttp().getResponse<Response>().status(413).json({ statusCode: 413, message });
  }
}
