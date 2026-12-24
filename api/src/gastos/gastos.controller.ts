import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { SoloRoles, UsuarioActual } from '../sesion/decoradores';
import type { Usuario } from '../sesion/usuario';
import {
  type DatosGasto,
  esquemaFiltros,
  esquemaGasto,
  esquemaId,
  esquemaNuevoGasto,
  esquemaRechazo,
  type Filtros,
  type NuevoGasto,
  type Rechazo,
} from './datos-gasto';
import { GastosService } from './gastos.service';

// El trabajador rinde gastos y el jefe los revisa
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

  @Get(':id/foto')
  // El navegador pregunta cada vez: al borrar los datos, la foto no queda disponible
  @Header('Cache-Control', 'private, no-cache')
  async verFoto(@UsuarioActual() usuario: Usuario, @Param('id', { schema: esquemaId }) id: string) {
    const { datos, tipo } = await this.gastos.verFoto(usuario, id);
    return new StreamableFile(datos, { type: tipo });
  }

  @Post()
  @SoloRoles('trabajador')
  crear(@UsuarioActual() usuario: Usuario, @Body({ schema: esquemaNuevoGasto }) datos: NuevoGasto) {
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

  @Post(':id/enviar')
  @HttpCode(200)
  @SoloRoles('trabajador')
  enviar(@UsuarioActual() usuario: Usuario, @Param('id', { schema: esquemaId }) id: string) {
    return this.gastos.enviar(usuario, id);
  }

  @Post(':id/aprobar')
  @HttpCode(200)
  @SoloRoles('jefe')
  aprobar(@UsuarioActual() usuario: Usuario, @Param('id', { schema: esquemaId }) id: string) {
    return this.gastos.resolver(usuario, id, null);
  }

  @Post(':id/rechazar')
  @HttpCode(200)
  @SoloRoles('jefe')
  rechazar(
    @UsuarioActual() usuario: Usuario,
    @Param('id', { schema: esquemaId }) id: string,
    @Body({ schema: esquemaRechazo }) { motivo }: Rechazo,
  ) {
    return this.gastos.resolver(usuario, id, motivo);
  }

  @Delete(':id')
  @HttpCode(204)
  @SoloRoles('trabajador')
  borrar(@UsuarioActual() usuario: Usuario, @Param('id', { schema: esquemaId }) id: string) {
    return this.gastos.borrar(usuario, id);
  }
}
