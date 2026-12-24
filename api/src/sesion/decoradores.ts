import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { Rol, Usuario } from './usuario';

export type PedidoConUsuario = Request & { usuario: Usuario };

export const ES_PUBLICA = 'esPublica';
/** Marca una ruta que se puede usar sin haber entrado. Todas las demás piden sesión. */
export const Publica = () => SetMetadata(ES_PUBLICA, true);

export const ROLES_PERMITIDOS = 'rolesPermitidos';
/** Marca una ruta que solo pueden usar algunos roles. */
export const SoloRoles = (...roles: Rol[]) => SetMetadata(ROLES_PERMITIDOS, roles);

/** Entrega el usuario de la sesión, que dejó SesionGuard. */
export const UsuarioActual = createParamDecorator(
  (_: unknown, contexto: ExecutionContext) =>
    contexto.switchToHttp().getRequest<PedidoConUsuario>().usuario,
);
