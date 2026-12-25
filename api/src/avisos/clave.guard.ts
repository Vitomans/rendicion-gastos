import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Entorno } from '../config/entorno';

const huella = (texto: string) => createHash('sha256').update(texto).digest();

/** Deja pasar solo a quien trae la clave de n8n. Si la API no tiene clave, no pasa nadie. */
@Injectable()
export class ClaveGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Entorno, true>) {}

  canActivate(contexto: ExecutionContext): boolean {
    const clave = this.config.get('CLAVE_N8N', { infer: true });
    const recibida = contexto.switchToHttp().getRequest<Request>().headers.authorization ?? '';
    // timingSafeEqual siempre demora lo mismo: el tiempo no da pistas de la clave
    if (!clave || !timingSafeEqual(huella(recibida), huella(`Bearer ${clave}`))) {
      throw new UnauthorizedException('Falta la clave o no es correcta.');
    }
    return true;
  }
}
