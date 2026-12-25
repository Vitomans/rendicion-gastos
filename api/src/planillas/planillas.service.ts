import { BadRequestException, Injectable } from '@nestjs/common';
import type { Filtros } from '../gastos/datos-gasto';
import { diaEnChile } from '../gastos/fechas';
import { GastosService } from '../gastos/gastos.service';
import type { Usuario } from '../sesion/usuario';
import { abrirPlanilla, PlanillaInvalida } from './abrir-planilla';
import { ejemplo, exportar } from './escribir-planilla';
import { type FilaLeida, interpretarFilas } from './interpretar-filas';

@Injectable()
export class PlanillasService {
  constructor(private readonly gastos: GastosService) {}

  /** La vista previa: qué se entendió de cada fila. No guarda nada. */
  async revisar(usuario: Usuario, archivo: Buffer) {
    const filas = await this.leer(archivo);
    const buenas = filas.flatMap(({ datos }) => (datos ? [datos] : []));
    const avisos = await this.gastos.avisosDe(usuario, buenas);
    return filas.map(({ datos, ...fila }) => ({
      ...fila,
      avisos: datos ? avisos.shift()! : [],
    }));
  }

  /**
   * Guarda como borradores las filas elegidas. Lee el archivo otra vez en lugar de recibir los datos
   * desde la página: así no hay que guardar nada entre un paso y el otro, y todo se revisa de nuevo.
   */
  async importar(usuario: Usuario, archivo: Buffer, elegidas: number[]) {
    const filas = await this.leer(archivo);
    const datos = [...new Set(elegidas)].map((numero) => {
      const fila = filas.find((f) => f.fila === numero);
      if (!fila?.datos) throw new BadRequestException(`La fila ${numero} no se puede guardar.`);
      return fila.datos;
    });
    await this.gastos.crearVarios(usuario, datos);
    return { guardados: datos.length };
  }

  async exportar(usuario: Usuario, filtros: Filtros): Promise<Buffer> {
    return exportar(await this.gastos.listar(usuario, filtros));
  }

  ejemplo(): Promise<Buffer> {
    return ejemplo(diaEnChile(new Date()));
  }

  private async leer(archivo: Buffer): Promise<FilaLeida[]> {
    try {
      return interpretarFilas(await abrirPlanilla(archivo));
    } catch (error) {
      if (error instanceof PlanillaInvalida) throw new BadRequestException(error.message);
      throw error;
    }
  }
}
