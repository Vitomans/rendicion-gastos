import { All, Controller, Delete, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import type { Response } from 'express';
import { type PedidoConUsuario, Publica, UsuarioActual } from '../sesion/decoradores';
import type { Usuario } from '../sesion/usuario';
import { AsistenteGuard } from './asistente.guard';
import { ClavesService } from './claves.service';
import { HerramientasService } from './herramientas.service';

/** La clave se crea y se borra desde la página, con la sesión de siempre. */
@Controller('asistente')
export class AsistenteController {
  constructor(private readonly claves: ClavesService) {}

  @Get()
  estado(@UsuarioActual() usuario: Usuario) {
    return this.claves.estado(usuario);
  }

  @Post()
  crear(@UsuarioActual() usuario: Usuario) {
    return this.claves.crear(usuario);
  }

  @Delete()
  @HttpCode(204)
  borrar(@UsuarioActual() usuario: Usuario) {
    return this.claves.borrar(usuario);
  }
}

/** Por aquí entra el asistente. Habla MCP, un idioma común para que una IA use otros programas. */
@Publica()
@UseGuards(AsistenteGuard)
@Controller('mcp')
export class McpController {
  constructor(private readonly herramientas: HerramientasService) {}

  @All()
  async atender(
    @UsuarioActual() usuario: Usuario,
    @Req() pedido: PedidoConUsuario,
    @Res() respuesta: Response,
  ) {
    // Uno nuevo por pedido: nada queda en memoria, así que sirve también en Vercel
    const atender = createMcpHandler(() => this.herramientas.servidorPara(usuario));
    await toNodeHandler(atender)(pedido, respuesta, pedido.body);
  }
}
