import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { UsuarioActual } from '../sesion/decoradores';
import type { Usuario } from '../sesion/usuario';
import { AvisosService } from './avisos.service';

/** Lo que ve cada persona en la página. */
@Controller('avisos')
export class AvisosController {
  constructor(private readonly avisos: AvisosService) {}

  @Get()
  listar(@UsuarioActual() usuario: Usuario) {
    return this.avisos.listar(usuario);
  }

  @Post('leidos')
  @HttpCode(204)
  marcarLeidos(@UsuarioActual() usuario: Usuario) {
    return this.avisos.marcarLeidos(usuario);
  }
}
