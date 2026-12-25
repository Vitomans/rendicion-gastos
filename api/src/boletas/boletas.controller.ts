import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { ArchivoMuyPesado } from '../archivo-muy-pesado';
import { SoloRoles, UsuarioActual } from '../sesion/decoradores';
import type { Usuario } from '../sesion/usuario';
import { BoletasService } from './boletas.service';
import { type Ejemplo, EJEMPLOS } from './ejemplos';

/** La página achica las fotos antes de mandarlas: una normal pesa menos de 500 KB. */
export const PESO_MAXIMO = 2 * 1024 * 1024;

const esquemaSubida = z.object({
  ejemplo: z.enum(EJEMPLOS, { error: 'ese ejemplo no existe' }).optional(),
});

@Controller('boletas')
@SoloRoles('trabajador')
export class BoletasController {
  constructor(private readonly boletas: BoletasService) {}

  @Post()
  @UseFilters(new ArchivoMuyPesado('La foto es demasiado pesada.'))
  // La foto queda en memoria: no se escribe en el disco del servidor
  @UseInterceptors(FileInterceptor('foto', { limits: { fileSize: PESO_MAXIMO, files: 1 } }))
  leer(
    @UsuarioActual() usuario: Usuario,
    @UploadedFile() archivo: Express.Multer.File | undefined,
    @Body({ schema: esquemaSubida }) { ejemplo }: { ejemplo?: Ejemplo },
  ) {
    if (!archivo) throw new BadRequestException('Falta la foto.');
    return this.boletas.leer(usuario, archivo.buffer, ejemplo);
  }
}
