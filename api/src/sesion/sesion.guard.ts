import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { leerClave } from './cookie';
import { ES_PUBLICA, PedidoConUsuario } from './decoradores';
import { SesionService } from './sesion.service';

/** Revisa la sesión en todas las rutas, menos en las marcadas con @Publica(). */
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sesion: SesionService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const lugares = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(ES_PUBLICA, lugares)) return true;

    const pedido = contexto.switchToHttp().getRequest<PedidoConUsuario>();
    const usuario = await this.sesion.usuarioDe(leerClave(pedido));
    if (!usuario) throw new UnauthorizedException('Tu sesión terminó. Entra de nuevo.');
    pedido.usuario = usuario;
    return true;
  }
}
