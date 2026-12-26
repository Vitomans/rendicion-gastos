import { Body, Controller, Delete, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';
import type { Entorno } from '../config/entorno';
import { COOKIE, leerClave, opcionesDeLaCookie } from './cookie';
import { Publica } from './decoradores';
import { ipDelVisitante } from './ip';
import { SesionService } from './sesion.service';
import { type Rol, ROLES, type Usuario } from './usuario';

const esquemaEntrar = z.object({ rol: z.enum(ROLES, { error: 'elige un rol válido' }) });

/** Lo que ve la página. El espacio es interno y no se manda. */
const aRespuesta = (usuario: Usuario | null) => ({
  usuario: usuario && { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol },
});

@Publica()
@Controller('sesion')
export class SesionController {
  private readonly cookie: CookieOptions;
  private readonly enVercel: boolean;

  constructor(
    private readonly sesion: SesionService,
    config: ConfigService<Entorno, true>,
  ) {
    const enProduccion = config.get('NODE_ENV', { infer: true }) === 'production';
    this.cookie = opcionesDeLaCookie(enProduccion);
    this.enVercel = Boolean(config.get('VERCEL', { infer: true }));
  }

  /** Quién está dentro. Sin sesión responde usuario null y no un error: entrar es opcional. */
  @Get()
  async ver(@Req() pedido: Request) {
    return aRespuesta(await this.sesion.usuarioDe(leerClave(pedido)));
  }

  @Post()
  async entrar(
    @Body({ schema: esquemaEntrar }) { rol }: { rol: Rol },
    @Req() pedido: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const { clave, usuario } = await this.sesion.entrar(
      rol,
      ipDelVisitante(pedido, this.enVercel),
      leerClave(pedido),
    );
    respuesta.cookie(COOKIE, clave, { ...this.cookie, expires: usuario.venceEn });
    return aRespuesta(usuario);
  }

  @Delete()
  @HttpCode(204)
  async salir(@Req() pedido: Request, @Res({ passthrough: true }) respuesta: Response) {
    await this.sesion.salir(leerClave(pedido));
    respuesta.clearCookie(COOKIE, this.cookie);
  }
}
