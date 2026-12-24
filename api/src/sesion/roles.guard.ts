import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PedidoConUsuario, ROLES_PERMITIDOS } from './decoradores';
import type { Rol } from './usuario';

/** Revisa el rol en las rutas marcadas con @SoloRoles(). Corre después de SesionGuard. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES_PERMITIDOS, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (!permitidos) return true;

    const { usuario } = contexto.switchToHttp().getRequest<PedidoConUsuario>();
    if (!permitidos.includes(usuario.rol)) {
      throw new ForbiddenException('Tu rol no puede hacer esto.');
    }
    return true;
  }
}
