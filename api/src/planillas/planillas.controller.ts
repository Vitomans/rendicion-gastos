import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { ArchivoMuyPesado } from '../archivo-muy-pesado';
import { esquemaFiltros, type Filtros } from '../gastos/datos-gasto';
import { SoloRoles, UsuarioActual } from '../sesion/decoradores';
import type { Usuario } from '../sesion/usuario';
import { plantilla } from './escribir-planilla';
import { FILAS_MAXIMAS } from './interpretar-filas';
import { PlanillasService } from './planillas.service';

/** 200 gastos pesan unos 20 KB */
export const PESO_MAXIMO = 1024 * 1024;

/** En un formulario con archivo todo llega como texto: "2,3,5" */
const esquemaElegidas = z.object({
  filas: z
    .string({ error: 'elige al menos una fila' })
    .regex(/^\d{1,5}(,\d{1,5})*$/, 'elige al menos una fila')
    .transform((texto) => texto.split(',').map(Number))
    .refine((filas) => filas.length <= FILAS_MAXIMAS, 'son demasiadas filas'),
});

const recibirArchivo = () =>
  UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: PESO_MAXIMO, files: 1 } }));

const comoDescarga = (datos: Buffer, nombre: string) =>
  new StreamableFile(datos, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    disposition: `attachment; filename="${nombre}.xlsx"`,
  });

@Controller('planillas')
@UseFilters(new ArchivoMuyPesado('La planilla es demasiado pesada.'))
export class PlanillasController {
  constructor(private readonly planillas: PlanillasService) {}

  /** Los mismos gastos y filtros de la lista: cada uno descarga solo lo que puede ver. */
  @Get('gastos')
  async exportar(
    @UsuarioActual() usuario: Usuario,
    @Query({ schema: esquemaFiltros }) filtros: Filtros,
  ) {
    return comoDescarga(await this.planillas.exportar(usuario, filtros), 'gastos');
  }

  @Get('plantilla')
  async plantilla() {
    return comoDescarga(await plantilla(), 'plantilla-gastos');
  }

  @Get('ejemplo')
  async ejemplo() {
    return comoDescarga(await this.planillas.ejemplo(), 'gastos-de-ejemplo');
  }

  @Post('revisar')
  @HttpCode(200)
  @SoloRoles('trabajador')
  @recibirArchivo()
  revisar(
    @UsuarioActual() usuario: Usuario,
    @UploadedFile() archivo: Express.Multer.File | undefined,
  ) {
    return this.planillas.revisar(usuario, exigir(archivo));
  }

  @Post('importar')
  @SoloRoles('trabajador')
  @recibirArchivo()
  importar(
    @UsuarioActual() usuario: Usuario,
    @UploadedFile() archivo: Express.Multer.File | undefined,
    @Body({ schema: esquemaElegidas }) { filas }: { filas: number[] },
  ) {
    return this.planillas.importar(usuario, exigir(archivo), filas);
  }
}

function exigir(archivo: Express.Multer.File | undefined): Buffer {
  if (!archivo) throw new BadRequestException('Falta la planilla.');
  return archivo.buffer;
}
