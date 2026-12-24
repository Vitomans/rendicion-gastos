import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { SoloRoles, UsuarioActual } from '../sesion/decoradores';
import type { Usuario } from '../sesion/usuario';
import {
  type DatosGasto,
  esquemaFiltros,
  esquemaGasto,
  esquemaId,
  type Filtros,
} from './datos-gasto';
import { GastosService } from './gastos.service';

// El trabajador rinde gastos y el jefe los revisa: por eso crear, editar y borrar son del trabajador
@Controller('gastos')
export class GastosController {
  constructor(private readonly gastos: GastosService) {}

  @Get()
  listar(@UsuarioActual() usuario: Usuario, @Query({ schema: esquemaFiltros }) filtros: Filtros) {
    return this.gastos.listar(usuario, filtros);
  }

  @Get(':id')
  ver(@UsuarioActual() usuario: Usuario, @Param('id', { schema: esquemaId }) id: string) {
    return this.gastos.ver(usuario, id);
  }

  @Post()
  @SoloRoles('trabajador')
  crear(@UsuarioActual() usuario: Usuario, @Body({ schema: esquemaGasto }) datos: DatosGasto) {
    return this.gastos.crear(usuario, datos);
  }

  @Put(':id')
  @SoloRoles('trabajador')
  editar(
    @UsuarioActual() usuario: Usuario,
    @Param('id', { schema: esquemaId }) id: string,
    @Body({ schema: esquemaGasto }) datos: DatosGasto,
  ) {
    return this.gastos.editar(usuario, id, datos);
  }

  @Delete(':id')
  @HttpCode(204)
  @SoloRoles('trabajador')
  borrar(@UsuarioActual() usuario: Usuario, @Param('id', { schema: esquemaId }) id: string) {
    return this.gastos.borrar(usuario, id);
  }
}
