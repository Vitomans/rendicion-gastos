import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { PedidoConUsuario } from '../sesion/decoradores';
import { ClavesService } from './claves.service';

/** Un asistente no tiene cookie: dice quién es con su clave, en "Authorization: Bearer ...". */
@Injectable()
export class AsistenteGuard implements CanActivate {
  constructor(private readonly claves: ClavesService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const pedido = contexto.switchToHttp().getRequest<PedidoConUsuario>();
    const clave = /^Bearer (\S+)$/i.exec(pedido.headers.authorization ?? '')?.[1];
    const usuario = clave ? await this.claves.usuarioDe(clave) : null;
    if (!usuario) {
      throw new UnauthorizedException('La clave no sirve o ya venció. Crea otra en Cuadra.');
    }
    pedido.usuario = usuario;
    return true;
  }
}
