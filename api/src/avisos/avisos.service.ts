import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { diaEnChile, semanaAnterior } from '../gastos/fechas';
import { Gasto } from '../gastos/gasto.schema';
import { visiblesPara } from '../gastos/gastos.service';
import type { Usuario } from '../sesion/usuario';
import { AvisoAutomatico, type TipoDeAviso } from './aviso.schema';
import type { NuevoAviso } from './datos-aviso';
import { DIAS_DE_ESPERA, ejemploDePendientes, ejemploDeSemana } from './ejemplos';
import { ResumenesService } from './resumenes.service';

/** Un recordatorio por día y un resumen por semana. */
function periodoDe(tipo: TipoDeAviso): string {
  const hoy = diaEnChile(new Date());
  return tipo === 'semana' ? semanaAnterior(hoy).desde : hoy;
}

@Injectable()
export class AvisosService {
  constructor(
    @InjectModel(AvisoAutomatico.name) private readonly avisos: Model<AvisoAutomatico>,
    @InjectModel(Gasto.name) private readonly gastos: Model<Gasto>,
    private readonly resumenes: ResumenesService,
  ) {}

  async listar(usuario: Usuario) {
    const avisos = await this.avisos.find(suyos(usuario)).sort({ creadoEn: -1, _id: -1 }).lean();
    // Los gastos se buscan ahora: así se ve si alguno ya se resolvió
    const gastos = await this.gastos
      .find({ $and: [visiblesPara(usuario), { _id: { $in: avisos.flatMap((a) => a.gastos) } }] })
      .lean();
    const porId = new Map(gastos.map((g) => [g._id.toString(), g]));
    return avisos.map(({ _id, tipo, titulo, texto, ejemplo, leido, creadoEn, gastos: ids }) => ({
      id: _id.toString(),
      tipo,
      titulo,
      texto,
      ejemplo,
      leido,
      creadoEn,
      gastos: ids.flatMap((id) => {
        const gasto = porId.get(id.toString());
        if (!gasto) return [];
        const { proveedor, total, estado } = gasto;
        return [{ id: id.toString(), proveedor, total, estado }];
      }),
    }));
  }

  async marcarLeidos(usuario: Usuario): Promise<void> {
    await this.avisos.updateMany({ ...suyos(usuario), leido: false }, { leido: true });
  }

  /** Guarda un aviso de n8n. Devuelve false si ya existía o si el visitante ya se fue. */
  async crear(aviso: NuevoAviso): Promise<boolean> {
    const espacio = new Types.ObjectId(aviso.espacio);
    const gasto = await this.gastos.findOne({ espacio }).select('venceEn').lean();
    if (!gasto) return false;
    const { para, tipo } = aviso;
    const creado = await this.guardar(aviso, periodoDe(tipo), gasto.venceEn, false);
    // El primero de verdad reemplaza al de ejemplo
    if (creado) await this.avisos.deleteMany({ espacio, para, tipo, ejemplo: true });
    return creado;
  }

  async crearEjemplos(espacio: string, venceEn: Date): Promise<void> {
    const [pendientes, semana] = await Promise.all([
      this.resumenes.pendientes(DIAS_DE_ESPERA, espacio),
      this.resumenes.semana(espacio),
    ]);
    const ejemplos = [...semana.map(ejemploDeSemana), ...pendientes.map(ejemploDePendientes)];
    await Promise.all(ejemplos.map((aviso) => this.guardar(aviso, 'ejemplo', venceEn, true)));
  }

  async borrarEspacio(espacio: string): Promise<void> {
    await this.avisos.deleteMany({ espacio });
  }

  /** Buscar y crear es un solo paso en MongoDB: si el aviso ya estaba, no cambia nada. */
  private async guardar(
    { espacio, para, tipo, titulo, texto, gastos }: NuevoAviso,
    periodo: string,
    venceEn: Date,
    ejemplo: boolean,
  ): Promise<boolean> {
    const { upsertedCount } = await this.avisos.updateOne(
      { espacio: new Types.ObjectId(espacio), para, tipo, periodo },
      {
        $setOnInsert: {
          titulo,
          texto,
          gastos: gastos.map((id) => new Types.ObjectId(id)),
          ejemplo,
          leido: false,
          creadoEn: new Date(),
          venceEn,
        },
      },
      { upsert: true },
    );
    return upsertedCount === 1;
  }
}

const suyos = ({ espacio, rol }: Usuario) => ({
  espacio: new Types.ObjectId(espacio),
  para: rol,
});
